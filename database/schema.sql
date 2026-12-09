-- Church Sunday Class Tracker Database Schema
-- Compatible with MySQL 8.0+ / MySQL Workbench

CREATE DATABASE IF NOT EXISTS `attendance`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `attendance`;

CREATE TABLE IF NOT EXISTS `teachers` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(60) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `role` ENUM('teacher', 'admin') NOT NULL DEFAULT 'teacher',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_teachers_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `classes` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `teacher_id` INT NULL,
  `teacher_name` VARCHAR(120) NULL,
  `age_range` VARCHAR(50) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_classes_name` (`name`),
  KEY `idx_classes_teacher` (`teacher_id`),
  CONSTRAINT `fk_classes_teacher`
    FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `students` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `class_id` INT NOT NULL,
  `teacher_id` INT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `age` TINYINT UNSIGNED NULL,
  `parent_name` VARCHAR(120) NULL,
  `parent_phone` VARCHAR(40) NULL,
  `notes` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_students_class_active` (`class_id`, `is_active`),
  KEY `idx_students_teacher` (`teacher_id`),
  CONSTRAINT `fk_students_class`
    FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_students_teacher`
    FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sunday_sessions` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `class_id` INT NOT NULL,
  `sunday_date` DATE NOT NULL,
  `memory_verse_ref` VARCHAR(120) NULL,
  `memory_verse_text` TEXT NULL,
  `lesson_title` VARCHAR(160) NULL,
  `teacher_notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_class_sunday` (`class_id`, `sunday_date`),
  KEY `idx_sessions_date` (`sunday_date`),
  CONSTRAINT `fk_sessions_class`
    FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sunday_records` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `session_id` INT NOT NULL,
  `student_id` INT NOT NULL,
  `is_present` TINYINT(1) NOT NULL DEFAULT 0,
  `offering_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `said_verse` TINYINT(1) NOT NULL DEFAULT 0,
  `notes` VARCHAR(255) NULL,
  `marked_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_session_student` (`session_id`, `student_id`),
  KEY `idx_records_student` (`student_id`),
  CONSTRAINT `fk_records_session`
    FOREIGN KEY (`session_id`) REFERENCES `sunday_sessions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_records_student`
    FOREIGN KEY (`student_id`) REFERENCES `students` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Helpful reporting view for MySQL Workbench
CREATE OR REPLACE VIEW `v_sunday_summary` AS
SELECT
  ss.id AS session_id,
  ss.sunday_date,
  c.id AS class_id,
  c.name AS class_name,
  ss.lesson_title,
  ss.memory_verse_ref,
  COUNT(sr.id) AS total_marked,
  COALESCE(SUM(CASE WHEN sr.is_present = 1 THEN 1 ELSE 0 END), 0) AS present_count,
  COALESCE(SUM(CASE WHEN sr.said_verse = 1 THEN 1 ELSE 0 END), 0) AS verses_count,
  COALESCE(SUM(sr.offering_amount), 0.00) AS total_offering
FROM sunday_sessions ss
JOIN classes c ON c.id = ss.class_id
LEFT JOIN sunday_records sr ON sr.session_id = ss.id
GROUP BY ss.id, ss.sunday_date, c.id, c.name, ss.lesson_title, ss.memory_verse_ref;
