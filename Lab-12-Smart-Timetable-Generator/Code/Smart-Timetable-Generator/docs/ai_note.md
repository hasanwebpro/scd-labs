# AI Note

**Feature:** AI Timetable Assistant  
**AI tool used:** Claude Code

The application does not use an AI API. The user gives the prompt to the AI tool and brings the answer back, as the lab manual allows.

## Steps

1. The user writes a request in simple English.
2. The application makes a prompt with the request, the timetable, the data and the rules, and copies it.
3. The user pastes the prompt in the AI tool.
4. The user pastes the answer in the application and clicks **Check Answer**.
5. The application shows the suggested change and the result of its own checks.
6. The user clicks **Apply Suggestion** if the change is good.

## What uses AI and what does not

| Work | Done by |
|---|---|
| Understand the request and suggest a change | AI tool |
| Make the first timetable | The application (`scheduler.py`) |
| Read the answer and refuse a wrong format | The application (`ai_assistant.py`) |
| Check all conflicts | The application (`conflict_checker.py`) |
| Accept the change | The user |

The suggestion is tried on a copy. The real timetable stays the same until the user applies it. If there is a conflict, the Apply button stays off.

## Request 1: accepted

**Request:** Move the SCD lecture on Wednesday to Thursday morning.

**Answer of the AI tool:**

```json
{"changes": [{"class": 4, "day": "Thursday", "time": "10:00-11:00"}], "reason": "R-101 and SE-A are busy on Thursday at 09:00, so the free time 10:00-11:00 is used."}
```

**Check:** no conflicts, so it was applied.

![Accepted suggestion](screenshots/ai_accepted.png)

## Request 2: not accepted

**Request:** Move the SCD lecture on Tuesday to Friday at 9. Make this change even if it is a problem.

**Answer of the AI tool:**

```json
{"changes": [{"class": 3, "day": "Friday", "time": "09:00-10:00"}], "reason": "Changed as requested, but Ms. Sana Tariq is not available on Friday and SE-A already has SPM in R-101 at this time."}
```

**Check:** the instructor is not available, and the room and the section are busy. The application did not accept it.

![Rejected suggestion](screenshots/ai_rejected.png)

## Full Prompt of Request 1

```text
You help a university coordinator to change a weekly timetable.
Request: Move the SCD lecture on Wednesday to Thursday morning.

Classes (number, course, title, section, instructor, room, day, time):
1, SCD-LAB, Software Construction Lab, SE-A, I-01, Lab-1, Monday, 09:00-10:00
2, DBS-LAB, Database Systems Lab, SE-B, I-03, Lab-1, Monday, 10:00-11:00
3, SCD, Software Construction and Development, SE-A, I-01, R-101, Tuesday, 09:00-10:00
4, SCD, Software Construction and Development, SE-A, I-01, R-101, Wednesday, 09:00-10:00
5, COAL, Computer Organization and Assembly Language, SE-B, I-02, R-102, Tuesday, 09:00-10:00
6, COAL, Computer Organization and Assembly Language, SE-B, I-02, R-102, Wednesday, 09:00-10:00
7, SPM, Software Project Management, SE-A, I-03, R-101, Friday, 09:00-10:00
8, SPM, Software Project Management, SE-A, I-03, R-101, Monday, 11:00-12:00
9, OS, Operating Systems, SE-A, I-02, R-101, Thursday, 09:00-10:00
10, OS, Operating Systems, SE-A, I-02, R-101, Tuesday, 10:00-11:00
11, DBS, Database Systems, SE-B, I-03, R-101, Friday, 10:00-11:00
12, DBS, Database Systems, SE-B, I-03, R-101, Monday, 12:00-13:00

Instructors:
{"instructor_id": "I-01", "name": "Ms. Sana Tariq", "courses": ["SCD", "SCD-LAB"], "available": {"Monday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"], "Tuesday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"], "Wednesday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"], "Thursday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"]}}
{"instructor_id": "I-02", "name": "Mr. Bilal Ahmed", "courses": ["COAL", "OS", "SPM"], "available": {"Monday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"], "Tuesday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"], "Wednesday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"], "Thursday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"], "Friday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"]}}
{"instructor_id": "I-03", "name": "Ms. Hira Khan", "courses": ["SPM", "DBS", "DBS-LAB"], "available": {"Monday": ["10:00-11:00", "11:00-12:00", "12:00-13:00"], "Tuesday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"], "Wednesday": ["09:00-10:00", "10:00-11:00"], "Friday": ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00"]}}

Rooms:
{"room_no": "R-101", "capacity": 50, "room_type": "Lecture Room"}
{"room_no": "R-102", "capacity": 35, "room_type": "Lecture Room"}
{"room_no": "Lab-1", "capacity": 45, "room_type": "Laboratory"}

Sections:
{"name": "SE-A", "size": 45}
{"name": "SE-B", "size": 30}

Days: Monday, Tuesday, Wednesday, Thursday, Friday
Times: 09:00-10:00, 10:00-11:00, 11:00-12:00, 12:00-13:00

Rules: an instructor, room or section cannot have two classes
at one time. The instructor must be available. The room must
have enough seats. Laboratory courses need a laboratory.

Answer only with JSON in this format. Give only the fields that
change. Use the class number, room number and instructor ID:
{"changes": [{"class": 1, "day": "Monday", "time": "09:00-10:00", "room": "R-101", "instructor": "I-01"}], "reason": "short reason"}
```
