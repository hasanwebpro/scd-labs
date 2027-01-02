def flatten_list(nested_list):
    result = []
    for item in nested_list:
        if isinstance(item, list):
            result += flatten_list(item)
        else:
            result.append(item)
    return result


nested = [1, [2, [3, 4], 5]]
print(flatten_list(nested))
