CREATE TABLE IF NOT EXISTS settings (
  id TINYINT UNSIGNED PRIMARY KEY,
  omniroute_base_url VARCHAR(500) NOT NULL DEFAULT '',
  omniroute_key_ciphertext TEXT NULL,
  scripting_model VARCHAR(160) NOT NULL DEFAULT 'antigravity/gemini-3-flash',
  image_engine VARCHAR(40) NOT NULL DEFAULT 'omp-google-flow',
  video_engine VARCHAR(40) NOT NULL DEFAULT 'omni_manual',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS workspaces (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS runs (
  id CHAR(36) PRIMARY KEY,
  brief TEXT NOT NULL,
  style VARCHAR(500) NOT NULL,
  episode_count SMALLINT UNSIGNED NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'planning',
  error_message TEXT NULL,
  visual_bible TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tasks (
  id CHAR(36) PRIMARY KEY,
  workspace_id CHAR(36) NULL,
  run_id CHAR(36) NULL,
  title VARCHAR(200) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY (run_id),
  INDEX (workspace_id, updated_at),
  CONSTRAINT fk_task_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE SET NULL,
  CONSTRAINT fk_task_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS characters (
  id CHAR(36) PRIMARY KEY,
  run_id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  image_prompt TEXT NOT NULL,
  image_path VARCHAR(500) NULL,
  INDEX (run_id),
  CONSTRAINT fk_character_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS properties (
  id CHAR(36) PRIMARY KEY,
  run_id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  image_prompt TEXT NOT NULL,
  image_path VARCHAR(500) NULL,
  INDEX (run_id),
  CONSTRAINT fk_property_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS locations (
  id CHAR(36) PRIMARY KEY,
  run_id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  image_prompt TEXT NOT NULL,
  image_path VARCHAR(500) NULL,
  INDEX (run_id),
  CONSTRAINT fk_location_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS episodes (
  id CHAR(36) PRIMARY KEY,
  run_id CHAR(36) NOT NULL,
  number SMALLINT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  summary TEXT NOT NULL,
  duration_seconds SMALLINT UNSIGNED NOT NULL DEFAULT 56,
  UNIQUE KEY (run_id, number),
  CONSTRAINT fk_episode_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS planning_context (
  run_id CHAR(36) PRIMARY KEY,
  bible_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_context_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS recovery_progress (
  run_id CHAR(36) PRIMARY KEY,
  episode_number SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  shot_number TINYINT UNSIGNED NOT NULL DEFAULT 1,
  stage VARCHAR(48) NOT NULL DEFAULT 'Planning',
  attempt SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  provider_retries SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  provider_resume_at BIGINT UNSIGNED NULL,
  root_cause TEXT NULL,
  strategy VARCHAR(100) NULL,
  history_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_progress_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS episode_drafts (
  run_id CHAR(36) NOT NULL,
  number SMALLINT UNSIGNED NOT NULL,
  draft_json LONGTEXT NOT NULL,
  PRIMARY KEY (run_id, number),
  CONSTRAINT fk_draft_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS shots (
  id CHAR(36) PRIMARY KEY,
  episode_id CHAR(36) NOT NULL,
  number TINYINT UNSIGNED NOT NULL,
  start_second SMALLINT UNSIGNED NOT NULL,
  end_second SMALLINT UNSIGNED NOT NULL,
  duration_seconds TINYINT UNSIGNED NOT NULL,
  story_change TEXT NOT NULL,
  storyboard TEXT NOT NULL,
  action_text TEXT NOT NULL,
  dialogue_text TEXT NOT NULL,
  camera_text TEXT NOT NULL,
  beats_json LONGTEXT NOT NULL,
  image_prompt TEXT NOT NULL,
  video_prompt LONGTEXT NOT NULL,
  image_path VARCHAR(500) NULL,
  UNIQUE KEY (episode_id, number),
  CONSTRAINT fk_shot_episode FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS shot_checkpoints (
  shot_id CHAR(36) PRIMARY KEY,
  draft_json LONGTEXT NOT NULL,
  plan_json LONGTEXT NOT NULL,
  recovery_json LONGTEXT NOT NULL,
  CONSTRAINT fk_checkpoint_shot FOREIGN KEY (shot_id) REFERENCES shots(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS actions (
  id CHAR(36) PRIMARY KEY,
  run_id CHAR(36) NOT NULL,
  target_type VARCHAR(24) NOT NULL,
  target_id CHAR(36) NOT NULL,
  kind VARCHAR(32) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (run_id, status),
  CONSTRAINT fk_action_run FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id CHAR(36) PRIMARY KEY,
  task_id CHAR(36) NOT NULL,
  role VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (task_id),
  CONSTRAINT fk_chat_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS image_jobs (
  job_id CHAR(36) PRIMARY KEY,
  logical_request_id VARCHAR(120) NOT NULL,
  project_id CHAR(36) NOT NULL,
  asset_id CHAR(36) NOT NULL,
  asset_type VARCHAR(32) NOT NULL,
  prompt_hash VARCHAR(64) NOT NULL,
  full_prompt TEXT NOT NULL,
  requested_model VARCHAR(100) NOT NULL DEFAULT 'Nano Banana 2.1',
  requested_aspect_ratio VARCHAR(20) NOT NULL DEFAULT '16:9',
  requested_resolution VARCHAR(20) NOT NULL DEFAULT '1K',
  output_count INT NOT NULL DEFAULT 1,
  reference_manifest TEXT NULL,
  verified_settings TEXT NULL,
  job_status VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
  generation_progress INT NOT NULL DEFAULT 0,
  submission_attempts INT NOT NULL DEFAULT 0,
  submission_locked INT NOT NULL DEFAULT 0,
  generation_card_identifier VARCHAR(120) NULL,
  output_path VARCHAR(500) NULL,
  output_dimensions VARCHAR(50) NULL,
  actual_image_format VARCHAR(20) NULL,
  error_code VARCHAR(50) NULL,
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completion_timestamp TIMESTAMP NULL,
  INDEX (project_id, asset_id),
  INDEX (job_status)
);
