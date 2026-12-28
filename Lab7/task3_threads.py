# Task 3: pause threads with sleep()
import threading
import time

RUN_TIME = 1.5  # both threads run for 1.5 seconds


def print_name(name, delay):
    count = 0
    end_time = time.time() + RUN_TIME
    while time.time() < end_time:
        count += 1
        print(f"Thread {name} - print {count}\n", end="")
        time.sleep(delay)


if __name__ == "__main__":
    thread_a = threading.Thread(target=print_name, args=("A", 0.1))
    thread_b = threading.Thread(target=print_name, args=("B", 0.3))

    thread_a.start()
    thread_b.start()
    thread_a.join()
    thread_b.join()
