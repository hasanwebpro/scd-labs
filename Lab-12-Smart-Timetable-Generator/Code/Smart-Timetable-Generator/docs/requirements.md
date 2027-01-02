# Requirements Analysis

## Problem

A university makes a weekly timetable for many courses, instructors, rooms and sections. Doing it by hand takes a lot of time and can cause clashes. This application makes the timetable, lets the user edit it and checks every change.

## Actors

| Actor | Type | What the actor does |
|---|---|---|
| Coordinator | Primary | Enters the data, generates, views, edits, saves and exports the timetable. |
| AI Tool | Participating | Gives a suggestion for a request written by the coordinator. |

## Functional Requirements

| ID | Requirement |
|---|---|
| FR-01 | Add, view, update and remove courses. |
| FR-02 | Add, view, update and remove instructors with their courses and free time slots. |
| FR-03 | Add, view, update and remove classrooms with capacity and type. |
| FR-04 | Change the working days and time slots. |
| FR-05 | Generate a weekly timetable. |
| FR-06 | View the timetable. Every class shows course, instructor, room, section, day and time. |
| FR-07 | Edit the day, time, room or instructor of a class. |
| FR-08 | Find and show conflicts. A timetable with conflicts is not saved. |
| FR-09 | Save the timetable in a JSON file and export it to a CSV file. |
| FR-10 | Ask an AI tool for a change, check the answer and apply it only after the user confirms. |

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
- One coordinator uses the application on one computer.
- All names in the sample data are made up.
