def parse_markdown_headers(text):
    result = []
    i = 0
    text_length = len(text)

    while i < text_length:
        if text[i] == "#":
            level = 0
            while i < text_length and text[i] == "#":
                level += 1
                i += 1

            if level > 2:
                result.append("#" * level)
            else:
                if i < text_length and text[i] == " ":
                    i += 1
                header = ""
                while i < text_length and text[i] != "\n":
                    header += text[i]
                    i += 1
                if level == 1:
                    result.append(header.upper() + "\n" + "=" * len(header))
                else:
                    result.append(header + "\n" + "-" * len(header))
        else:
            result.append(text[i])
            i += 1

    return "".join(result)


test1 = "# Main Title\nContent here\n## Subsection"
test2 = "Text before\n# Header in middle\nText after"
test3 = "### This should remain unchanged"
test4 = "#### Also unchanged\n# But this gets formatted"

print(parse_markdown_headers(test1))
print(parse_markdown_headers(test2))
print(parse_markdown_headers(test3))
print(parse_markdown_headers(test4))
