# 1. Technology stack

I want you to act as a senior full-stack developer. I am building Penu, a clone of the Temu online shop, for my Software Construction and Development project. Use React for the frontend and the screens the user sees, Express with Node.js for the backend and MySQL for the database.

Follow the MVC (Model-View-Controller) architecture and keep all data in MySQL. Use a JSON file only if it is explicitly required. Use only free tools, keep the project on my D: drive and leave my earlier version unchanged.

Before writing anything, explain why this stack suits an online shop, what its limits are and what you would need from me. Do not assume a requirement I have not given. Ask me.

# 2. Project analysis

Based on the above requirements, analyse the project before writing any code. Study how Temu handles login, products, cart, checkout, orders and search. Identify the most suitable ADT for this project and explain how it will be used throughout the application. I expect the shopping cart to be the core ADT, so justify it or propose a better one.

Identify all the entities and classes, such as users, sellers, products, variants, orders, payments, shipments, returns, reviews and coupons. List all functional and non-functional requirements as R1, R2 and onwards, identify all the CRUD operations and say how each requirement will be tested.

Identify any assumptions or missing requirements. If anything is missing, list it before proceeding.

# 3. PSP design templates

Based on the project requirements, develop the four PSP design templates: the OST (Operational Specification Template), which is external and dynamic, the FST (Functional Specification Template), external and static, the SST (State Specification Template), internal and dynamic, and the LST (Logic Specification Template), internal and static.

Cover how shoppers, sellers and the admin use the system and the mistakes they can make, the main classes and their methods, the states of an order, a shipment and a return, and the pseudocode for checkout, payment, returns, search and the cart. Use the same names in every template and trace each requirement to at least one of them.

After completing all templates, identify any missing functionality and any conflicting requirements, and list anything missing before implementation. Wait for my approval before writing code.

# 4. MVC architecture and SOLID principles

Based on the above requirements and design, plan the architecture before building it. React is the view, Express controllers handle the requests, and the services and repositories form the model.

Apply the SOLID principles strictly. Each class has one responsibility, new behaviour is added without rewriting stable code, any implementation can replace another behind its interface, interfaces stay small, and services depend on interfaces and never on the database itself.

Controllers call services and only repositories touch the database. Keep the code simple, do not repeat it and do not add a pattern unless it solves a problem we actually have. Show me the folder structure and the main dependencies, and list anything that is missing.

# 5. Backend development

## Requirement 1: Core ADT

Develop the backend step by step, one requirement at a time, and stop after each one so I can check it. Based on the above requirements, create the core CartLines class with all required methods: add, set quantity, remove and loading of saved data.

Keep one line per product option and a quantity between 1 and 99, and never change an old value in place. Write its tests first. Based on the above requirements, list if anything is missing.

## Requirement 2: Supporting classes

Based on the above requirements, create all the supporting classes required by the project, such as User, Seller, Product, Order, Payment, Shipment, Review and Coupon. Use only those that are relevant.

Give each class a clear responsibility, keep its data protected and explain how the classes relate to each other. Based on the above requirements, list if anything is missing.

## Requirement 3: MVC structure

Based on the above requirements, create the complete backend MVC structure. Include the models, controllers, routes, services where required, utilities, configuration and the database connection.

Keep settings and passwords in an environment file and never in the code. After implementation, list if anything is missing based on the above requirements.

## Requirement 4: Business logic

Based on the above requirements, implement all the backend business logic, including create, read, update, delete, search, sort, filter and validation. Only implement the operations the project needs.

Cover the cart, checkout, coupons, payment with a test card, order tracking, returns, reviews and support. The admin must be able to add and edit products as well as remove them. If the project needs them, add an order receipt and a sales export for the admin. Based on the above requirements, list if anything is missing.

## Requirement 5: Database

Based on the above requirements, connect the application with MySQL, create all the required tables and implement the complete database operations, with keys, constraints and indexes.

Use transactions where several tables change together, and lock the row a decision depends on, so that nobody is charged or refunded twice and stock is never oversold. Based on the above requirements, list if anything is missing.

## Requirement 6: Validation, errors and security

Based on the above requirements, implement input validation, exception handling, proper error messages and logging where required. An error message must help the user without showing internal details.

Secure the login as well. Hash passwords, limit repeated sign-in attempts and make sure a shopper can never see the orders or addresses of another shopper. If it can be done with free tools, add password reset by email. Based on the above requirements, list if anything is missing.

## Requirement 7: Data persistence

Based on the above requirements, implement data persistence. MySQL holds all the data, so add JSON export or import only if the project requires it.

Nothing may be lost when the application restarts, and the database must be easy to set up again on another computer. Based on the above requirements, list if anything is missing.

## Requirement 8: Unit tests

Based on the above requirements, write unit tests for all backend classes and methods.

For every method include normal input, the limits, wrong input and errors. A test must fail before its fix and pass after it. Show the real results, including any failure. Based on the above requirements, list if anything is missing.

## Requirement 9: Comparison with the design

Based on the above requirements, compare the complete backend implementation with the OST, FST, SST and LST. Identify missing features, logical errors, failing cases and design violations.

Fix all identified issues and verify the implementation again. Based on the above requirements, list if anything is still missing.

# 6. Frontend development

## Requirement 1: React project

Based on the above requirements, after the backend is fully completed and verified, develop the frontend.

Create the complete React project with its folder structure, routing, components and layout. Build shared buttons, cards, forms and messages once and reuse them. Based on the above requirements, list if anything is missing.

## Requirement 2: GUI screens

Based on the above requirements, design all the required screens, such as login, register, home, dashboard, search, product details, cart, checkout, orders, profile, and the add, edit and delete screens. Create only the screens the project needs.

Call the shop Penu, give it its own icon and keep an orange theme. Make the admin panel modern. Do not use emojis as pictures. Use proper icons and free product photos. Based on the above requirements, list if anything is missing.

## Requirement 3: Connecting the APIs

Based on the above requirements, connect the frontend with the backend APIs, implementing GET, POST, PUT and DELETE, and handle the API responses correctly.

Every request from React must reach a real Express route, and a test should prove it. Based on the above requirements, list if anything is missing.

## Requirement 4: Forms and responsive design

Based on the above requirements, implement form validation, loading indicators, error handling, success messages and responsive design. Every screen must also say what to do when it has nothing to show.

The site must be comfortable on a phone, with no sideways scrolling, and it must work with a keyboard, with a name on every field and button. Based on the above requirements, list if anything is missing.

## Requirement 5: Frontend testing

Based on the above requirements, test the complete frontend, fix all bugs and verify all features.

Run the browser journeys for a shopper, a seller and the admin on a desktop and on a phone, and report the real results. Based on the above requirements, list if anything is missing.

# 7. Final verification

Based on the above requirements, perform a complete project review. Compare the final application with the OST, FST, SST and LST, and verify that every requirement has been implemented.

Identify any missing functionality, fix all remaining issues and repeat the verification until no missing requirements remain. Review your own work as a strict examiner would and tell me what you would mark down.

At the end, provide a final project summary, the implemented features, the remaining limitations, if any, and suggestions for future improvements, such as email updates about orders, more than one language and suggestions based on what a shopper has viewed.

Give me the source code as one zip file without passwords or installed packages.
