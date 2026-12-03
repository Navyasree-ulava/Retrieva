import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

const longText =
  "Employees may work remotely two days a week with manager approval. " +
  "Filler sentence about equipment. ".repeat(20);

const passage = {
  chunk_id: "c1",
  document_id: "d1",
  file_name: "remote_policy.pdf",
  chunk_index: 0,
  page_number: 2,
  heading: null,
  text: longText,
  score: 0.0412,
  dense_rank: 1,
  dense_score: 0.81,
  dense_rrf: 0.0246,
  sparse_rank: 2,
  sparse_score: 1.4,
  sparse_rrf: 0.0161,
};

function json(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

function answerFor(body: { question: string; mode: string }, text: string) {
  return {
    question: body.question,
    mode: body.mode,
    answer: text,
    insufficient_context: false,
    cited_sources: [1],
    sources: [
      { ...passage, source_number: 1 },
      { ...passage, chunk_id: "c2", source_number: 2 },
    ],
    context_truncated: false,
  };
}

let documents: unknown[];
let answerText: string;
let fetchMock: ReturnType<typeof vi.fn>;

const calls = (path: string) =>
  fetchMock.mock.calls
    .filter(([url]) => url === path)
    .map(([, init]) => JSON.parse(init.body));

beforeEach(() => {
  documents = [];
  answerText = "Two days a week [Source 1].";
  fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === "/api/documents" && init?.method === "POST") {
      documents = [{ document_id: "d1", file_name: "remote_policy.pdf", chunk_count: 1 }];
      return json(documents[0]);
    }
    if (url === "/api/documents") return json(documents);
    if (url === "/api/answer") {
      return json(answerFor(JSON.parse(String(init?.body)), answerText));
    }
    if (url === "/api/search") {
      const { mode } = JSON.parse(String(init?.body));
      const results =
        mode === "sparse" ? [passage] : [passage, { ...passage, chunk_id: "c2" }];
      return json({ query: "q", mode, results });
    }
    return json({ detail: "unexpected" }, 500);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

async function uploadFile() {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText("No documents yet.");
  const file = new File(["hello"], "remote_policy.pdf", { type: "application/pdf" });
  await user.upload(screen.getByLabelText("Upload document"), file);
  await screen.findByText("remote policy");
  return user;
}

describe("Retrieva", () => {
  it("prompts for an upload before asking", async () => {
    render(<App />);
    expect(await screen.findByText("Upload a document to get started.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Compare methods" })).toBeDisabled();
  });

  it("asks a question and shows the answer, citation chip and cited source", async () => {
    const user = await uploadFile();
    await user.type(screen.getByLabelText("Question"), "How many remote days?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    const answer = (await screen.findByText("Answer")).closest("section")!;
    expect(within(answer).getByText(/Two days a week/)).toBeVisible();
    expect(within(answer).getByRole("button", { name: "Source 1" })).toBeVisible();
    expect(within(answer).getByText("Hybrid retrieval")).toBeVisible();

    expect(screen.getByText("How many remote days?", { selector: "p" })).toBeVisible();
    expect(screen.getByText("1 cited")).toBeVisible();
    expect(calls("/api/answer")[0]).toMatchObject({
      question: "How many remote days?",
      mode: "hybrid",
      document_id: null,
    });
  });

  it("uses the selected retrieval method for answers", async () => {
    const user = await uploadFile();
    await user.type(screen.getByLabelText("Question"), "remote");
    await user.click(screen.getByRole("radio", { name: "Sparse" }));
    await user.click(screen.getByRole("button", { name: "Ask" }));

    expect(await screen.findByText("Sparse retrieval")).toBeVisible();
    expect(calls("/api/answer")[0]).toMatchObject({ mode: "sparse" });
  });

  it("renders bullet lists and bold text in answers", async () => {
    answerText = "A request must include:\n- **A written request** [Source 1]\n- A risk owner";
    const user = await uploadFile();
    await user.type(screen.getByLabelText("Question"), "exception request");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    const items = await screen.findAllByRole("listitem");
    const bullets = items.filter((item) => item.textContent?.includes("risk owner"));
    expect(bullets).toHaveLength(1);
    expect(screen.getByText("A written request").tagName).toBe("STRONG");
  });

  it("hides uncited passages until asked and expands long passages", async () => {
    const user = await uploadFile();
    await user.type(screen.getByLabelText("Question"), "remote days");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    const other = await screen.findByText(/1 other retrieved passage not cited/);
    await user.click(other);
    expect(screen.getAllByText("Source 2").length).toBeGreaterThan(0);

    const expand = screen.getAllByRole("button", { name: "Show full passage" })[0];
    await user.click(expand);
    expect(screen.getAllByRole("button", { name: "Show less" }).length).toBeGreaterThan(0);
  });

  it("compares dense, sparse and hybrid side by side", async () => {
    const user = await uploadFile();
    await user.type(screen.getByLabelText("Question"), "remote");
    await user.click(screen.getByRole("button", { name: "Compare methods" }));

    expect(await screen.findByText("Hybrid (RRF)")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Dense" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Sparse" })).toBeVisible();
    expect(calls("/api/search").map((body) => body.mode).sort()).toEqual([
      "dense",
      "hybrid",
      "sparse",
    ]);
    expect(calls("/api/answer")).toHaveLength(0);
  });

  it("flags answers that have insufficient context", async () => {
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url === "/api/answer") {
        return json({
          question: "pizza?",
          mode: "hybrid",
          answer: "The provided documents do not contain enough information.",
          insufficient_context: true,
          cited_sources: [],
          sources: [],
          context_truncated: false,
        });
      }
      if (init?.method === "POST") {
        documents = [{ document_id: "d1", file_name: "remote_policy.pdf", chunk_count: 1 }];
        return json(documents[0]);
      }
      return json(documents);
    });
    const user = await uploadFile();
    await user.type(screen.getByLabelText("Question"), "pizza?");
    await user.click(screen.getByRole("button", { name: "Ask" }));
    expect(await screen.findByText(/Not enough information/)).toBeVisible();
  });

  it("shows the server's error message", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation((url: string, init?: RequestInit) =>
      init?.method === "POST"
        ? json({ detail: "Only .txt, .md, .pdf and .docx files are supported." }, 415)
        : json([]),
    );
    render(<App />);
    await screen.findByText("No documents yet.");
    await user.upload(
      screen.getByLabelText("Upload document"),
      new File(["x"], "a.txt", { type: "text/plain" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Only .txt, .md"),
    );
  });
});
