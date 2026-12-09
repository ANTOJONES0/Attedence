-- Optional Sample Seed Data for MySQL Workbench
USE `attendance`;

INSERT IGNORE INTO `classes` (`name`, `teacher_name`, `age_range`)
VALUES
  ('Primary Class', 'Sister Rachel', 'Ages 5-8'),
  ('Junior Class', 'Brother Thomas', 'Ages 9-12');

INSERT INTO `students` (`class_id`, `teacher_id`, `full_name`, `age`, `parent_name`, `parent_phone`)
SELECT c.id, c.teacher_id, s.full_name, s.age, s.parent_name, s.parent_phone
FROM `classes` c
JOIN (
  SELECT 'Primary Class' AS class_name, 'Hannah Grace' AS full_name, 7 AS age, 'Sarah Grace' AS parent_name, '555-0101' AS parent_phone
  UNION ALL SELECT 'Primary Class', 'Miriam Patel', 6, 'Priya Patel', '555-0102'
  UNION ALL SELECT 'Primary Class', 'Caleb Wright', 8, 'Joshua Wright', '555-0103'
  UNION ALL SELECT 'Junior Class', 'Daniel Brooks', 10, 'Mark Brooks', '555-0104'
  UNION ALL SELECT 'Junior Class', 'Samuel Chen', 11, 'David Chen', '555-0105'
  UNION ALL SELECT 'Junior Class', 'Esther Morales', 9, 'Elena Morales', '555-0106'
) s ON s.class_name = c.name
WHERE NOT EXISTS (
  SELECT 1 FROM `students` st WHERE st.full_name = s.full_name AND st.class_id = c.id
);
