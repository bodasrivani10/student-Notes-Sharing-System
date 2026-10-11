CREATE DATABASE IF NOT EXISTS studyshare
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE studyshare;

CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_id VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS students (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  branch VARCHAR(100) NOT NULL DEFAULT '',
  year VARCHAR(30) NOT NULL DEFAULT '',
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  subject VARCHAR(120) NOT NULL,
  description TEXT,
  semester VARCHAR(50) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_type VARCHAR(120) NOT NULL,
  file_size BIGINT UNSIGNED NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  uploaded_by INT UNSIGNED NOT NULL,
  downloads INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('approved', 'pending', 'rejected') NOT NULL DEFAULT 'approved',
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notes_student FOREIGN KEY (uploaded_by) REFERENCES students(id) ON DELETE CASCADE,
  INDEX idx_notes_subject (subject),
  INDEX idx_notes_uploaded_by (uploaded_by),
  FULLTEXT INDEX idx_notes_search (title, subject, description)
);

CREATE TABLE IF NOT EXISTS activities (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_name VARCHAR(120) NOT NULL,
  role ENUM('student', 'admin', 'system') NOT NULL,
  action VARCHAR(120) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_activities_created_at (created_at)
);

INSERT INTO admins (admin_id, name, email, password_hash)
SELECT 'ADM001', 'System Administrator', 'admin@demo.com', '$2a$12$IBOdiDujgnhpq3Bon0ELceRQXH2B6Co8ITRADY1iCueLKVwp2mEz6'
WHERE NOT EXISTS (SELECT 1 FROM admins WHERE email = 'admin@demo.com');

INSERT INTO students (student_id, name, email, password_hash, branch, year, status)
SELECT 'STU001', 'Alex Rivers', 'student@demo.com', '$2a$10$9O7M7.o5FMcQg3nuu4qvpetgjH6.bW5DpCzofml6aHudiBMLhSpR.', 'Computer Science', '3rd Year', 'active'
WHERE NOT EXISTS (SELECT 1 FROM students WHERE email = 'student@demo.com');

