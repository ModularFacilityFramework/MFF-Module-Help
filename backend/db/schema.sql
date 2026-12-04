-- This module's own tables. No migrations, ever - this file is the single
-- source of truth for this module's schema, edited directly (same rule as
-- mff-core's own App_backend/install/schema.sql). Every table MUST be
-- prefixed with module.manifest.json's tablePrefix ("help_").
--
-- Imported by mff-core's own moduleDatabaseProvisioner.js, against this
-- module's own dedicated database (mff_module_<id>) created for it at
-- Install/Update time. User ids point into core's database, so no foreign keys
-- to them.

-- Articles written by staff in the app (procedures, policies).
CREATE TABLE IF NOT EXISTS help_articles (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  category VARCHAR(20) NOT NULL DEFAULT 'other',
  audience VARCHAR(10) NOT NULL DEFAULT 'all',
  version INT NOT NULL DEFAULT 1,
  created_by BIGINT NOT NULL,
  updated_by BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The modules an article is tagged with. No row means a general article.
CREATE TABLE IF NOT EXISTS help_article_modules (
  article_id BIGINT NOT NULL,
  module_id VARCHAR(64) NOT NULL,
  PRIMARY KEY (article_id, module_id),
  CONSTRAINT help_article_modules_article FOREIGN KEY (article_id) REFERENCES help_articles (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- "Was this useful?" answers and "Report a problem" messages on help pages.
CREATE TABLE IF NOT EXISTS help_feedback (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  module_id VARCHAR(64) NOT NULL,
  page VARCHAR(150) NOT NULL,
  kind VARCHAR(12) NOT NULL,
  message VARCHAR(2000) NOT NULL DEFAULT '',
  user_id BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  handled_at TIMESTAMP NULL DEFAULT NULL,
  handled_by BIGINT NULL DEFAULT NULL,
  KEY help_feedback_page (user_id, module_id, page)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- CryoEM reference (ported from the old app's Knowledge Base). Typed in by
-- staff; nothing is calculated. A magnification carries one optional tag,
-- linked by id. Tags live here until core has shared tags (lib/tags.js).
CREATE TABLE IF NOT EXISTS help_tags (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  UNIQUE KEY help_tags_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS help_magnifications (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  magnification VARCHAR(50) NOT NULL,       -- in thousands
  tag_id BIGINT NULL DEFAULT NULL,
  pixel_size DECIMAL(10,3) NOT NULL,        -- angstrom
  field_of_view DECIMAL(12,2) NOT NULL,     -- nm2 (square nanometres), as on screen
  total_dose DECIMAL(10,2) NOT NULL,        -- e/angstrom2
  version INT NOT NULL DEFAULT 1,
  CONSTRAINT help_magnifications_tag FOREIGN KEY (tag_id) REFERENCES help_tags (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS help_hole_sizes (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  magnification_id BIGINT NOT NULL,
  hole_size DECIMAL(10,2) NOT NULL,         -- micrometre
  shots_center INT NOT NULL,
  movies_per_hour_center INT NOT NULL,
  shots_sides INT NOT NULL,
  movies_per_hour_sides INT NOT NULL,
  CONSTRAINT help_hole_sizes_magnification FOREIGN KEY (magnification_id) REFERENCES help_magnifications (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS help_session_outcomes (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  session_date DATE NOT NULL,
  microscope VARCHAR(100) NOT NULL,
  eer1_pixel_size DECIMAL(10,3) NOT NULL,   -- angstrom per pixel
  eer2_pixel_size DECIMAL(10,3) NOT NULL,   -- angstrom per pixel
  total_dose DECIMAL(10,2) NOT NULL,        -- e/angstrom2
  movies_kept INT NOT NULL,
  reject_percent DECIMAL(5,2) NOT NULL,
  movies_with_particles INT NOT NULL,
  particles_total INT NOT NULL,
  particles_range_min INT NOT NULL,
  particles_range_max INT NOT NULL,
  particles_average DECIMAL(10,2) NOT NULL,
  resolution DECIMAL(10,3) NOT NULL,        -- angstrom
  version INT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
