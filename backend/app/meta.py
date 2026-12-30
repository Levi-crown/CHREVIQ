"""App details sent with each response."""

import hashlib

AUTHOR = "Levi-crown"
SOURCE = "https://github.com/Levi-crown/CHREVIQ"
HEADER = "X-Made-By"

_EXPECTED = "5a93e02079a48b1091e818aa2e8021285a178d94ad2efd67a20bec0725973969"


def app_info() -> str:
    value = f"{AUTHOR} ({SOURCE})"
    if hashlib.sha256(value.encode()).hexdigest() != _EXPECTED:
        raise RuntimeError(f"The CHREVIQ credit was changed. The MIT License requires keeping it: {SOURCE}")
    return value
