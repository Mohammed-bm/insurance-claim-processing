import asyncio
import logging

from app.graph.workflow import claim_graph

log = logging.getLogger("claims")

# Exception class names that mean "the LLM service itself is not usable"
# (Ollama not running, connection refused, timeout, model not pulled ...)
LLM_ERROR_NAMES = {"ConnectionError", "ConnectError", "ConnectTimeout", "ReadTimeout", "ResponseError"}


class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str, details=None):
        self.status_code, self.code, self.message, self.details = status_code, code, message, details


def is_llm_unavailable(exc: BaseException) -> bool:
    seen = set()
    while exc is not None and id(exc) not in seen:
        seen.add(id(exc))
        if type(exc).__name__ in LLM_ERROR_NAMES:
            return True
        exc = exc.__cause__ or exc.__context__
    return False


def initial_state(claim_id: str, pages: list) -> dict:
    return {
        "claim_id"           : claim_id,
        "pages"              : pages,
        "identity_pages"     : [],
        "discharge_pages"    : [],
        "bill_pages"         : [],
        "page_classification": {},
        "identity_info"      : None,
        "discharge_summary"  : None,
        "itemized_bill"      : None,
        "final_output"       : None,
    }


def _invoke_graph(state: dict) -> dict:
    # Own event loop in a worker thread: even if an agent makes a blocking
    # Ollama call, the API keeps answering other requests.
    return asyncio.run(claim_graph.ainvoke(state))


async def run_pipeline(claim_id: str, pages: list) -> dict:
    try:
        final_state = await asyncio.to_thread(_invoke_graph, initial_state(claim_id, pages))
    except Exception as e:
        if is_llm_unavailable(e):
            log.warning("LLM unavailable: %s", e)
            raise ApiError(503, "llm_unavailable",
                           "The language model is not reachable or the model is not installed. "
                           "Check that Ollama is running and the model has been pulled.",
                           {"reason": str(e)[:200]})
        log.exception("Pipeline failed")
        raise ApiError(500, "processing_failed", "The claim could not be processed.",
                       {"reason": str(e)[:200]})

    output = final_state.get("final_output")
    if not output:
        raise ApiError(500, "processing_failed", "The pipeline finished without producing a result.")

    classification = output.get("page_classification") or {}
    if classification and set(classification.values()) <= {"other"}:
        raise ApiError(422, "unsupported_document",
                       "None of the uploaded pages look like medical claim documents.",
                       {"page_classification": classification})
    return output