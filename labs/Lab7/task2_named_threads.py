"""Task 2: three named threads - Writer, Reader and Logger."""
import threading
import time

FILE_NAME = "shopping_list.txt"
ITEMS = ["Milk", "Bread", "Eggs", "Tea"]

file_ready = threading.Event()  # Writer sets this when the file is complete


def show(line_number, message):
    # \n is inside the text so two outputs do not join on one line
    name = threading.current_thread().name
    print(f"{name:<6} | line {line_number} | {message}\n", end="")


def write_file():
    with open(FILE_NAME, "w", encoding="utf-8") as file:
        for number, item in enumerate(ITEMS, start=1):
            file.write(item + "\n")
            show(number, f"wrote '{item}'")
            time.sleep(0.05)
    file_ready.set()


def read_file():
    file_ready.wait()  # do not open the file before Writer is done
    with open(FILE_NAME, encoding="utf-8") as file:
        for number, text in enumerate(file, start=1):
            show(number, f"read '{text.strip()}'")
            time.sleep(0.05)


def write_log():
    for number in range(1, 6):
        show(number, "program is running")
        time.sleep(0.08)


if __name__ == "__main__":
    threads = [
        threading.Thread(target=read_file, name="Reader"),
        threading.Thread(target=write_file, name="Writer"),
        threading.Thread(target=write_log, name="Logger"),
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
