-- Add department contact number
ALTER TABLE departments
    ADD COLUMN phone VARCHAR(30) NULL AFTER dept_name;
