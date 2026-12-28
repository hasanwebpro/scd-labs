# Task 2: three threads with names - Writer, Reader and Logger
import threading
import time

FILE_NAME = "shopping_list.txt"


def show(line_number, message):
    # Print the name of the running thread and the line number
    name = threading.current_thread().name
    print(f"{name} - line {line_number}: {message}\n", end="")


def write_file():
    items = ["Milk", "Bread", "Eggs"]
    with open(FILE_NAME, "w", encoding="utf-8") as file:
        for number, item in enumerate(items, start=1):
            file.write(item + "\n")
            show(number, "wrote " + item)
            time.sleep(0.1)


def read_file():
    with open(FILE_NAME, encoding="utf-8") as file:
        for number, line in enumerate(file, start=1):
            show(number, "read " + line.strip())
            time.sleep(0.1)


def write_log():
    for number in range(1, 6):
        show(number, "program is running")
        time.sleep(0.1)


if __name__ == "__main__":
    writer = threading.Thread(target=write_file, name="Writer")
    reader = threading.Thread(target=read_file, name="Reader")
    logger = threading.Thread(target=write_log, name="Logger")

    logger.start()
    writer.start()
    writer.join()   # wait for Writer, so the file is ready for Reader
    reader.start()

    reader.join()
    logger.join()
