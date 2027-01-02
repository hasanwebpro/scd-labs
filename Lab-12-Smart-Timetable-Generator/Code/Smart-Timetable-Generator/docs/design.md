# Design

## Use Case Diagram

![Use case diagram](usecase.png)

## Class Diagram

![Class diagram](class_diagram.png)

The checks are in `Timetable` and the input rules are in `UniversityData`. They do not use the screens, so they can be tested without opening the application.

## Data Design

All data is saved in one JSON file.

| Item | Saved as | Fields |
|---|---|---|
| Days | list | `"Monday"`, `"Tuesday"`, ... |
| Time slots | list | `"09:00-10:00"`, `"10:00-11:00"`, ... |
| Section | object | name, size |
| Course | object | code, title, sessions, instructor_id, section, needs_lab |
| Instructor | object | instructor_id, name, courses, available |
| Classroom | object | room_no, capacity, room_type |
| Class in the timetable | object | course_code, instructor_id, room_no, day, slot |

- `available` has the free time slots of each day, for example `{"Monday": ["09:00-10:00"]}`.
- A class does not save the section, because the section is already saved in the course.
- In the program, sections, courses, instructors and rooms are kept in dictionaries, so they can be found quickly by code.

## Application Flowchart

![Application flowchart](flowchart.png)

## How the Timetable is Generated

1. The laboratory classes are placed first, because they have fewer rooms.
2. Each class is tried in every free slot and room.
3. If a class fits without a conflict, the program moves to the next class.
4. If a class does not fit anywhere, the program goes back and moves the class before it. This method is called backtracking.
5. The program first tries the days that have fewer classes, so the classes are spread over the week.
