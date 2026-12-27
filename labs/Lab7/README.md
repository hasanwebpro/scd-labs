# Lab 7: Concurrent Programming

**Objective:** design and implement concurrent programs with threads and processes.

## How to run

You need Python 3.7 or newer. Open this folder in a terminal and run:

```bash
python task1_two_threads.py
python task2_named_threads.py
python task3a_sleep.py
python task3b_processes.py
python task4_compare.py
python task5_shared_counter.py
```

## Tasks

### Task 1: Two threads (`task1_two_threads.py`)

Thread A and Thread B each print a hello message 5 times. `start()` begins a thread and `join()` waits for it to end. The messages mix together because the operating system switches between the threads, so the order can change on every run.

> 📷 **Screenshot 1:** _add my own screenshot here_

### Task 2: Named threads (`task2_named_threads.py`)

`Writer` writes a file, `Reader` reads it and `Logger` prints messages. Every line shows the thread name and a line number. Reader starts first but waits on an `Event`, which Writer sets when the file is complete. Without it, Reader could open a file that is missing or half written.

> 📷 **Screenshot 2:** _add my own screenshot here_

### Task 3a: Pausing with `sleep()` (`task3a_sleep.py`)

**Why does A print more often?** A sleeps for 0.1 seconds and B for 0.3 seconds. While B is asleep once, A wakes up about three times. Both threads run during the same period, but a sleeping thread does nothing, so the one with shorter sleeps prints more.

> 📷 **Screenshot 3a:** _add my own screenshot here_

### Task 3b: Two processes (`task3b_processes.py`)

One process prints 1 to 10 and the other prints A to Z. The `pid` (process ID) is different for each, which shows that they are separate programs. The `if __name__ == "__main__":` line is required on Windows, because each new process loads the file again.

> 📷 **Screenshot 3b:** _add my own screenshot here_

### Task 4: Threads compared with processes (`task4_compare.py`)

Both versions count to 5 million twice. In standard Python, the Global Interpreter Lock (GIL) lets only one thread run Python code at a time, so two threads take turns. Two processes each have their own Python interpreter and can use two CPU cores together. Processes are therefore usually faster for heavy calculation, although starting them takes some extra time. Threads are a good choice when the work is mostly waiting, such as for files or the network.

| Run on my PC | Time |
|---|---|
| 2 threads | _fill in_ |
| 2 processes | _fill in_ |

> 📷 **Screenshot 4:** _add my own screenshot here_

### Task 5: Shared counter (`task5_shared_counter.py`)

Threads share the memory of one process, so they can change the same global variable. Each process has its own copy, so the main program's counter stays at 0.

**Mechanism used:** `multiprocessing.Value`, which keeps the number in shared memory, together with its built-in lock. The lock is needed because `+= 1` is really three steps: read, add and write. Without the lock, both processes could read the same number and one update would be lost. The final process counter is 200,000.

> 📷 **Screenshot 5:** _add my own screenshot here_

## Adding the screenshots

1. Switch VS Code to light mode: press `Ctrl+K`, then `Ctrl+T`, and choose **Light Modern**.
2. Run each file yourself and take a screenshot of the code and the terminal (`Win+Shift+S`).
3. Save the pictures in a `screenshots` folder here, for example `screenshots/task1.png`.
4. Replace each 📷 line above with `![Task 1](screenshots/task1.png)`.
