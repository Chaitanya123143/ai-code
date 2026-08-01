from app.utils.helpers import (extract_first_code_block, parse_generation,
                               strip_markdown_code_blocks)


def test_strip_markdown_code_blocks():
    assert strip_markdown_code_blocks("```python\nprint('x')\n```") == "print('x')"
    assert strip_markdown_code_blocks("just plain text") == "just plain text"
    assert strip_markdown_code_blocks("```\ncode\n```") == "code"


def test_extract_first_code_block():
    text = "Here is the code:\n```python\nprint('a')\n```\nDone"
    assert extract_first_code_block(text) == "print('a')"


def test_parse_generation_json():
    text = '{"code": "print(1)", "explanation": "prints one"}'
    code, explanation = parse_generation(text)
    assert code == "print(1)"
    assert explanation == "prints one"


def test_parse_generation_fenced_json():
    text = '```json\n{"code": "print(2)", "explanation": "prints two"}\n```'
    code, explanation = parse_generation(text)
    assert code == "print(2)"
    assert explanation == "prints two"


def test_parse_generation_markdown_block():
    text = "Explanation before.\n```python\nprint(3)\n```\nAfter."
    code, explanation = parse_generation(text)
    assert code == "print(3)"
    assert "Explanation before" in explanation


def test_parse_generation_double_encoded_json():
    text = (
        '{"code": "{\\"code\\": \\"print(42)\\n\\", '
        '\\"explanation\\": \\"prints 42\\"}", "explanation": ""}'
    )
    code, explanation = parse_generation(text)
    assert code == "print(42)"
    assert explanation == "prints 42"


def test_parse_generation_fenced_code_with_quotes():
    text = (
        "```python\n"
        'def greet(name: str) -> str:\n'
        '    """Return a friendly greeting."""\n'
        '    return f"Hello, {name}!"\n'
        "```\n"
        "Greets a person by name."
    )
    code, explanation = parse_generation(text)
    assert code == (
        'def greet(name: str) -> str:\n'
        '    """Return a friendly greeting."""\n'
        '    return f"Hello, {name}!"'
    )
    assert "Greets a person by name." in explanation


def test_parse_generation_plain_code_kept_intact():
    text = '{"code": "result = {\\"a\\": 1}", "explanation": "dict literal"}'
    code, explanation = parse_generation(text)
    assert code == 'result = {"a": 1}'
    assert explanation == "dict literal"
