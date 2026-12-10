"""Privacy redaction applied to raw records before they are saved.

The source is public, but this repository does not republish personal data: CPF numbers that appear
inside sole-proprietor business names are masked, and free-text fields (which can name public servants)
are blanked. No metric uses either."""
import re

FREE_TEXT = ("objeto", "informacoesComplementares")
CPF = re.compile(r"(?<!\d)(\d{3}\.?\d{3}\.?\d{3}-?\d{2})(?!\d)")


def redact(record):
    out = dict(record)
    name = out.get("nomeRazaoSocialFornecedor")
    if name:
        out["nomeRazaoSocialFornecedor"] = CPF.sub("[CPF removed]", name)
    for key in FREE_TEXT:
        if out.get(key):
            out[key] = None
    return out
