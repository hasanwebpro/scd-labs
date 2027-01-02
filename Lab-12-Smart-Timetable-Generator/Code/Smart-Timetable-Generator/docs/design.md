# Design

The design follows the steps of the Booch method: identify the classes, find their work, find their relationships, and then write the interface of each class.

## Step 1: Identify the Classes

The nouns of the problem and the use cases were listed first. Each noun was kept or removed with a reason.

| Noun | Decision | Reason |
|---|---|---|
| Course, Section, Instructor, Classroom | Class | The application saves their data. |
| Time slot | Class (`TimeSlot`) | It has a day, a start and an end, and it can overlap. |
| Timetable | Class | It keeps all classes of the week. |
| Class in the timetable | Class (`ScheduleEntry`) | It joins a course, an instructor, a room and a slot. |
| University | Class | It keeps all the data together. |
| Conflict | Not a class | It is only a message, so `ConflictChecker` returns it as text. |
| Day, capacity, room type, availability | Attribute | They are values of other classes. |
| Coordinator, Student | Not a class | They are actors outside the system. |
| CSV file, PDF file | Not a class | They are only output. |

Classes for the screens and for the work were added after this. They come from the use cases.

| Type | Meaning | Classes |
|---|---|---|
| Boundary | Talks with an actor | `DataView`, `TimetableView`, `ScheduleView`, `AssistantView`, `AiTool` |
| Control | Does the work of the use cases | `DataController`, `TimetableController`, `Scheduler`, `ConflictChecker`, `AiAssistant` |
| Entity | Keeps the data | `University`, `Timetable`, `ScheduleEntry`, `Course`, `Section`, `Instructor`, `Classroom`, `TimeSlot` |

## Step 2: Find the Work of Each Class

| Class | Work | Needs |
|---|---|---|
| `DataController` | Saves and removes courses, instructors, rooms, sections and time slots. | `University` |
| `TimetableController` | Generates, edits, saves, opens and exports the timetable. | `Scheduler`, `ConflictChecker`, `University` |
| `Scheduler` | Finds a place for every class. | `ConflictChecker`, `University` |
| `ConflictChecker` | Checks all scheduling constraints. | `University` |
| `AiAssistant` | Makes the prompt and checks the answer of the AI tool. | `ConflictChecker`, `University` |
| `University` | Keeps the data and refuses wrong input. | `Timetable` |
| `Timetable` | Keeps the classes of the week. | `ScheduleEntry` |

## Step 3: Find the Relationships

- A University has one Timetable, and a Timetable contains many ScheduleEntry objects. Both are aggregation.
- A Section takes many courses. An Instructor teaches many courses.
- One ScheduleEntry has one Course, one Instructor, one Classroom and one TimeSlot.
- Every view uses a controller. The views never change the data themselves.

## Step 4: Class Diagram

![Class diagram](class_diagram.png)

The checks are in `ConflictChecker` and the input rules are in `University`. They do not use the screens, so they can be tested without opening the application.

`AiTool` is not in the code, because it is outside the system. Small helper methods are not shown in the diagram.

## Data Design

All data is saved in one JSON file.

| Item | Saved as | Fields |
|---|---|---|
| Days | list | `"Monday"`, `"Tuesday"`, ... |
| Times | list | `"09:00-10:00"`, `"10:00-11:00"`, ... |
| Section | object | name, size |
| Course | object | code, title, sessions, instructor_id, section, needs_lab |
| Instructor | object | instructor_id, name, courses, available |
| Classroom | object | room_no, capacity, room_type |
| Class in the timetable | object | course_code, instructor_id, room_no, day, time |

- `available` has the free times of each day, for example `{"Monday": ["09:00-10:00"]}`.
- A class does not save the section, because the section is already saved in the course.
- In the program, sections, courses, instructors and rooms are kept in dictionaries, so they can be found quickly by code.

## Application Flowchart

![Application flowchart](flowchart.png)

## How the Timetable is Generated

1. The laboratory classes are placed first, because they have fewer rooms.
2. Each class is tried in every slot and room.
3. If a class fits without a conflict, the program moves to the next class.
4. If a class does not fit anywhere, the program goes back and moves the class before it. This method is called backtracking.
5. The program first tries the days that have fewer classes, so the classes are spread over the week.
