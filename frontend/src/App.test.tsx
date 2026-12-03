import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

const passage = {
  chunk_id: "c1",
  document_id: "d1",
  file_name: "policy.txt",
  chunk_index: 0,
  page_number: null,
  heading: null,
  text: "Employees may work remotely two days a week.",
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

let documents: unknown[];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  documents = [];
  fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === "/api/documents" && init?.method === "POST") {
      documents = [{ document_id: "d1", file_name: "policy.txt", chunk_count: 1 }];
      return json(documents[0]);
    }
    if (url === "/api/documents") return json(documents);
    if (url === "/api/answer") {
      return json({
        question: "q",
        answer: "Two days a week [Source 1].",
        insufficient_context: false,
        cited_sources: [1],
        sources: [{ ...passage, source_number: 1 }],
        context_truncated: false,
      });
    }
    if (url === "/api/search") {
      return json({ query: "q", mode: "sparse", results: [passage] });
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
  const file = new File(["hello"], "policy.txt", { type: "text/plain" });
  await user.upload(screen.getByLabelText("Upload document"), file);
  await screen.findByText("policy.txt");
  return user;
}

describe("Retrieva", () => {
  it("prompts for an upload before asking", async () => {
    render(<App />);
    expect(await screen.findByText("Upload a document to get started.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();
  });

  it("uploads a document, asks a question and shows cited sources", async () => {
    const user = await uploadFile();
    await user.type(screen.getByLabelText("Question"), "How many remote days?");
    await user.click(screen.getByRole("button", { name: "Ask" }));

    const answer = (await screen.findByText("Answer")).closest("section")!;
    expect(within(answer).getByText(/Two days a week/)).toBeVisible();
    expect(within(answer).getByRole("button", { name: "Source 1" })).toBeVisible();
    expect(screen.getByText("Sources")).toBeVisible();
    expect(screen.getByText("Retrieval details")).toBeVisible();

    const call = fetchMock.mock.calls.find(([url]) => url === "/api/answer")!;
    expect(JSON.parse(call[1].body)).toEqual({
      question: "How many remote days?",
      document_id: null,
    });
  });

  it("shows matching passages for the chosen retrieval mode", async () => {
    const user = await uploadFile();
    await user.type(screen.getByLabelText("Question"), "remote");
    await user.click(screen.getByRole("radio", { name: "Sparse" }));
    await user.click(screen.getByRole("button", { name: "Search passages" }));

    expect(await screen.findByText("Passages (sparse)")).toBeVisible();
    const call = fetchMock.mock.calls.find(([url]) => url === "/api/search")!;
    expect(JSON.parse(call[1].body)).toMatchObject({ mode: "sparse" });
  });

  it("flags answers that have insufficient context", async () => {
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url === "/api/answer") {
        return json({
          question: "q",
          answer: "The provided documents do not contain enough information.",
          insufficient_context: true,
          cited_sources: [],
          sources: [],
          context_truncated: false,
        });
      }
      if (init?.method === "POST") {
        documents = [{ document_id: "d1", file_name: "policy.txt", chunk_count: 1 }];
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
