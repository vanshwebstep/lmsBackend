# MySQL Setup For LearnFlow LMS

Database name:

```text
lms_db
```

Main schema file:

```text
E:\lms-backend\database\schema.sql
```

## Option 1: MySQL Workbench / phpMyAdmin

1. Open MySQL Workbench or phpMyAdmin.
2. Open `E:\lms-backend\database\schema.sql`.
3. Run the full file.
4. Confirm database `lms_db` is created.

## Option 2: Terminal

```bash
mysql -u root -p < E:\lms-backend\database\schema.sql
```

## Demo Login Accounts

Password for all accounts:

```text
password123
```

Accounts:

```text
admin@learnflow.local
coach@learnflow.local
student@learnflow.local
```

## Tables Created

Core:

```text
users
user_profiles
courses
course_requirements
course_outcomes
payments
enrollments
notifications
sessions
revoked_tokens
password_otps
reset_tokens
platform_settings
uploads
```

Learning/content:

```text
lessons
lesson_topics
lesson_progress
assignments
assignment_submissions
quizzes
quiz_questions
quiz_attempts
certificates
```

## Send Me These Values After You Create DB-

```text
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=lms_db
```

## Backend Will Be Split Like This

After DB is ready, current big API file will be changed into this easy structure:

```text
src/server.js
src/app.js
src/config/db.js
src/config/env.js
src/middleware/auth.js
src/middleware/roles.js
src/utils/password.js
src/utils/token.js
src/utils/response.js
src/routes/auth.routes.js
src/routes/admin.routes.js
src/routes/coach.routes.js
src/routes/student.routes.js
src/routes/course.routes.js
src/routes/payment.routes.js
src/routes/notification.routes.js
src/routes/search.routes.js
src/controllers/auth.controller.js
src/controllers/admin.controller.js
src/controllers/coach.controller.js
src/controllers/student.controller.js
src/controllers/course.controller.js
src/controllers/payment.controller.js
src/controllers/notification.controller.js
src/models/user.model.js
src/models/course.model.js
src/models/payment.model.js
src/models/enrollment.model.js
src/models/notification.model.js
```

This keeps each API small and readable.
