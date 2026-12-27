"""Task 1: two threads printing messages at the same time."""
import threading
import time


def say_hello(sender, times=5):
    for count in range(1, times + 1):
        # \n is inside the text so two outputs do not join on one line
        print(f"Hello from {sender} (message {count})\n", end="")
        time.sleep(0.1)  # a short wait gives the other thread a turn


if __name__ == "__main__":
    threads = [threading.Thread(target=say_hello, args=(letter,)) for letter in "AB"]

    for t in threads:
        t.start()
    for t in threads:
        t.join()

    print("Both threads have finished.")
