import re
from inspect import getsource

def parse_answer(text, digits):
    lines = [line.strip() for line in str(text or "").strip().splitlines()]
    lines = [re.sub(r"^\*\*(ANSWER:.*?)\*\*$", r"\1", line) for line in lines]
    if not lines or not lines[-1].startswith("ANSWER:") or sum(line.startswith("ANSWER:") for line in lines) != 1:
        return None
    value = lines[-1][7:].strip()
    if value.upper() == "NONE":
        return "NONE"
    value = "".join(digits.get(c, c) for c in value)
    match = re.fullmatch(r"(?:₹|INR|Rs\.?)?\s*(-?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,2}(?:,[0-9]{2})+,[0-9]{3}))\s*(?:/-|\.)?", value, re.I)
    if not match:
        return None
    value = match.group(1).replace(",", "")
    return int(value) if re.fullmatch(r"-?[0-9]{1,15}", value) else None


def parser_source():
    return getsource(parse_answer)
