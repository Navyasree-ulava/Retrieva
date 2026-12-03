import pytest

from app.answer import (
    INSUFFICIENT_CONTEXT_ANSWER,
    MAX_SOURCES,
    answer_question,
    build_context,
    find_citations,
    openai_generator,
)
from app.errors import GenerationError
from app.indexing import index_file
from app.rrf import Result
from app.search import Retriever
from app.store import Hit
from tests.fakes import FakeLLM


@pytest.fixture
def retriever(tmp_path, store, embedder):
    path = tmp_path / "policy.txt"
    path.write_text(
        "Employees may work remotely two days each week with manager approval.",
        encoding="utf-8",
    )
    index_file(path, store=store, embedder=embedder)
    return Retriever(store, embedder)


def result(number: int, text: str = "some evidence") -> Result:
    hit = Hit(f"c{number}".ljust(64, "0"), "d" * 64, "f.txt", number, text, 1.0)
    return Result(hit=hit, score=1.0)


def test_grounded_answer_returns_text_with_verified_citations(retriever):
    llm = FakeLLM("Remote work is allowed two days a week [Source 1].")
    answer = answer_question("how many remote days", retriever=retriever, generate=llm)

    assert answer.answer.startswith("Remote work")
    assert answer.cited == [1]
    assert not answer.insufficient_context
    assert answer.sources[0].result.hit.file_name == "policy.txt"

    system_prompt, user_prompt = llm.calls[0]
    assert "[Source 1]" in user_prompt and "File: policy.txt" in user_prompt
    assert "how many remote days" in user_prompt
    assert "only the document context" in system_prompt


def test_no_retrieved_context_skips_the_model(store, embedder):
    llm = FakeLLM()
    answer = answer_question(
        "anything", retriever=Retriever(store, embedder), generate=llm
    )
    assert answer.answer == INSUFFICIENT_CONTEXT_ANSWER
    assert answer.insufficient_context and answer.sources == [] and answer.cited == []
    assert llm.calls == []


def test_model_reporting_insufficient_context_returns_no_citations(retriever):
    llm = FakeLLM(INSUFFICIENT_CONTEXT_ANSWER)
    answer = answer_question("pizza?", retriever=retriever, generate=llm)
    assert answer.insufficient_context and answer.sources == [] and answer.cited == []


def test_invalid_citations_are_retried_once_then_succeed(retriever):
    replies = iter(["No citations here.", "Fixed answer [Source 1]."])
    calls = []

    def generate(system_prompt, user_prompt):
        calls.append(1)
        return next(replies)

    answer = answer_question("remote", retriever=retriever, generate=generate)
    assert answer.answer == "Fixed answer [Source 1]." and len(calls) == 2


def test_persistently_invalid_citations_raise(retriever):
    llm = FakeLLM("Made up [Source 9].")
    with pytest.raises(GenerationError, match="invalid citations"):
        answer_question("remote", retriever=retriever, generate=llm)
    assert len(llm.calls) == 2


def test_blank_question_is_rejected(retriever):
    with pytest.raises(ValueError):
        answer_question("  ", retriever=retriever, generate=FakeLLM())


def test_find_citations_rules():
    assert find_citations("A [Source 2] B [Source 1] C [Source 2]", [1, 2]) == [2, 1, 2]
    for bad in ("none", "[Source 3]", "[source 1]", "[Source one]"):
        with pytest.raises(ValueError):
            find_citations(bad, [1, 2])
    assert find_citations("see [note] [Source 1]", [1]) == [1]


def test_context_is_numbered_and_capped():
    sources, context, truncated = build_context([result(i) for i in range(12)])
    assert len(sources) == MAX_SOURCES and truncated
    assert [s.number for s in sources] == list(range(1, MAX_SOURCES + 1))
    assert "[Source 8]" in context and "[Source 9]" not in context


def test_context_respects_character_budget():
    big = "x" * 7000
    sources, _, truncated = build_context([result(1, big), result(2, big)])
    assert len(sources) == 1 and truncated


# ---- OpenAI adapter (stubbed client, no network) ---------------------------


class StubResponses:
    def __init__(self, error=None):
        self.error = error
        self.calls = []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        return type("Response", (), {"output_text": "Answer [Source 1]."})()


def make_generator(monkeypatch, responses, api_key="sk-test"):
    stub = type("Client", (), {"responses": responses})()
    monkeypatch.setattr("app.answer.OpenAI", lambda **kwargs: stub)
    return openai_generator(api_key, "test-model")


def test_openai_generator_sends_system_and_user_prompts(monkeypatch):
    responses = StubResponses()
    generate = make_generator(monkeypatch, responses)
    assert generate("system text", "user text") == "Answer [Source 1]."
    call = responses.calls[0]
    assert call["model"] == "test-model"
    assert call["input"] == [
        {"role": "system", "content": "system text"},
        {"role": "user", "content": "user text"},
    ]


def test_openai_generator_requires_an_api_key(monkeypatch):
    generate = make_generator(monkeypatch, StubResponses(), api_key="  ")
    with pytest.raises(GenerationError, match="OPENAI_API_KEY"):
        generate("s", "u")


def test_openai_errors_become_generation_errors(monkeypatch):
    import httpx
    from openai import AuthenticationError, OpenAIError

    request = httpx.Request("POST", "https://api.openai.com/v1/responses")
    rejected = AuthenticationError(
        "bad key", response=httpx.Response(401, request=request), body=None
    )
    generate = make_generator(monkeypatch, StubResponses(rejected))
    with pytest.raises(GenerationError, match="rejected the API key"):
        generate("s", "u")

    generate = make_generator(monkeypatch, StubResponses(OpenAIError("boom")))
    with pytest.raises(GenerationError, match="request failed"):
        generate("s", "u")
