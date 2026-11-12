"""Recognise errors that mean 'the LLM service itself is unusable'
(Ollama not running, connection refused, timeout, model not pulled)."""

LLM_ERROR_NAMES = {"ConnectionError", "ConnectError", "ConnectTimeout", "ReadTimeout", "ResponseError"}


def is_llm_unavailable(exc) -> bool:
    seen = set()
    while exc is not None and id(exc) not in seen:
        seen.add(id(exc))
        if type(exc).__name__ in LLM_ERROR_NAMES:
            return True
        exc = exc.__cause__ or exc.__context__
    return False