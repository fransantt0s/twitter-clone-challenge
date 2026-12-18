import pytest

from apps.tweets.mentions import MAX_MENTIONS, extract_mentions


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("hi @Ana and @ana", ["ana"]),
        ("@bob then @alice", ["bob", "alice"]),
        ("email me at a@b.com", []),
        ("@@ana", []),
        ("@ab is too short", []),
        ("(@juan_p) rocks!", ["juan_p"]),
        ("trailing punctuation @marta.", ["marta"]),
        ("no mentions here", []),
        # Parity with the frontend regex: only ASCII handle chars block a match.
        ("josé@ana", ["ana"]),
    ],
)
def test_extract_mentions(text, expected):
    assert extract_mentions(text) == expected


def test_extract_mentions_caps_at_max():
    text = " ".join(f"@user{i:02d}" for i in range(12))

    assert len(extract_mentions(text)) == MAX_MENTIONS == 10
