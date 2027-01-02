# Requirements Analysis

This is the first step of the Booch method. The problem is studied first, then the actors and the use cases are identified. The classes are identified after this, in [design.md](design.md).

## Problem

A university makes a weekly timetable for many courses, instructors, rooms and sections. Doing it by hand takes a lot of time and can cause clashes. This application makes the timetable, lets the coordinator edit it and checks every change.

## Actors

| Actor | Type | What the actor does |
|---|---|---|
| Coordinator | Primary | Enters the data, generates, edits, views, saves and exports the timetable. |
| Instructor | Participating | Views own teaching schedule. |
| AI Tool | Participating | Suggests a change for the request of the coordinator. |
| Student | Participating | Views the schedule of own section. |

## Use Cases

Every use case has one actor only. The names are a verb and a noun.

| Actor | Use cases |
|---|---|
| Coordinator | Manage Courses, Manage Instructors, Manage Rooms, Manage Sections, Manage Time Slots, Generate Timetable, Edit Timetable, Save Timetable, View Timetable, Export Timetable |
| Instructor | View Teaching Schedule |
| AI Tool | Suggest Change |
| Student | View Class Schedule |

![Use case diagram](usecase.png)

| Relationship | Reason |
|---|---|
| Generate Timetable and Edit Timetable include Check Conflicts | The conflicts are checked every time. |
| Request AI Change extends Edit Timetable | It is an optional way to edit. |
| Request AI Change includes Suggest Change | The request always needs an answer from the AI tool. |
| Export Timetable extends View Timetable | Exporting is optional after viewing. |
| Export CSV File and Export PDF File are types of Export Timetable | Generalization is used, because both of them export the same timetable. |

## Functional Requirements

| ID | Requirement | Use case |
|---|---|---|
| FR-01 | Add, view, update and remove courses. | Manage Courses |
| FR-02 | Add, view, update and remove instructors with their courses and free time slots. | Manage Instructors |
| FR-03 | Add, view, update and remove classrooms with capacity and type. | Manage Rooms |
| FR-04 | Change the working days and time slots. | Manage Time Slots |
| FR-05 | Generate a weekly timetable. | Generate Timetable |
| FR-06 | View the timetable. Every class shows course, instructor, room, section, day and time. | View Timetable |
| FR-07 | Edit the day, time, room or instructor of a class. | Edit Timetable |
| FR-08 | Find and show conflicts. A timetable with conflicts is not saved. | Check Conflicts |
| FR-09 | Save the timetable in a JSON file and export it to CSV or PDF. | Save Timetable, Export Timetable |
| FR-10 | Ask an AI tool for a change, check the answer and apply it only after the user confirms. | Request AI Change |
| FR-11 | Add, view, update and remove sections with the number of students. | Manage Sections |
| FR-12 | Show one instructor or one section its own schedule. | View Teaching Schedule, View Class Schedule |

## Scheduling Constraints

1. An instructor cannot teach two classes at the same time.
2. A room cannot have two classes at the same time.
3. A section cannot attend two classes at the same time.
4. A class must be in a time slot when its instructor is free.
5. The room must have enough seats for the section.
6. A laboratory course must be in a laboratory. Other courses must be in a lecture room.
7. The instructor must be assigned to the course.
8. Every course must get its weekly number of classes.

## Assumptions

- One class takes one time slot.
- The time slots of a day do not overlap.
- A course belongs to one section. If two sections study the same course, it is added twice with two codes.
- The application runs on one computer, so there is no login. The role is chosen from the **View as** list.
- All names in the sample data are made up.
