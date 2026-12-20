DROP DATABASE IF EXISTS bloodlink;
CREATE DATABASE bloodlink CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bloodlink;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_code VARCHAR(10) NOT NULL UNIQUE,
  role ENUM('donor','recipient','admin') NOT NULL DEFAULT 'donor',
  name VARCHAR(100) NOT NULL,
  email VARCHAR(120) NULL UNIQUE,
  phone VARCHAR(25) NOT NULL UNIQUE,
  phone2 VARCHAR(25) NULL,
  password_hash VARCHAR(255) NOT NULL,
  city VARCHAR(60) DEFAULT 'Lahore',
  area VARCHAR(100) NULL,
  address VARCHAR(255) NULL,
  dob DATE NULL,
  gender ENUM('male','female','other') NULL,
  blood_group VARCHAR(3) NULL,
  hospital VARCHAR(200) NULL,
  hospital_address VARCHAR(255) NULL,
  required_units INT NULL,
  required_date DATE NULL,
  urgency ENUM('normal','critical') NULL,
  notes TEXT NULL,
  last_donation DATE NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_role (role),
  INDEX idx_donor_search (role, is_verified, is_available, blood_group, city)
) ENGINE=InnoDB;

CREATE TABLE blood_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_code VARCHAR(16) NOT NULL UNIQUE,
  recipient_id INT NOT NULL,
  donor_id INT NOT NULL,
  blood_group VARCHAR(3) NOT NULL,
  units INT NOT NULL DEFAULT 1,
  hospital VARCHAR(200) NULL,
  hospital_address VARCHAR(255) NULL,
  city VARCHAR(60) NULL,
  area VARCHAR(100) NULL,
  required_date DATE NULL,
  urgency ENUM('normal','critical') DEFAULT 'normal',
  notes TEXT NULL,
  status ENUM('pending','accepted','declined','in_progress','fulfillment_pending','fulfilled','cancelled','expired') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  accepted_at TIMESTAMP NULL,
  declined_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  actual_donation_date DATE NULL,
  completed_units INT NULL,
  donor_confirmed TINYINT(1) DEFAULT 0,
  donor_confirmed_at TIMESTAMP NULL,
  recipient_confirmed TINYINT(1) DEFAULT 0,
  recipient_confirmed_at TIMESTAMP NULL,
  admin_confirmed TINYINT(1) DEFAULT 0,
  admin_confirmed_at TIMESTAMP NULL,
  FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_req_donor (donor_id, status),
  INDEX idx_req_recipient (recipient_id, status),
  INDEX idx_req_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE request_status_history (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL,
  status VARCHAR(30) NOT NULL,
  changed_by INT NULL,
  note VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (request_id) REFERENCES blood_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_rsh_req (request_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE conversations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL UNIQUE,
  donor_id INT NOT NULL,
  recipient_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (request_id) REFERENCES blood_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE messages (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  sender_id INT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  read_at TIMESTAMP NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_msg_conv (conversation_id, id)
) ENGINE=InnoDB;

CREATE TABLE notifications (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(150) NOT NULL,
  body VARCHAR(500) NULL,
  ref_type VARCHAR(30) NULL,
  ref_id INT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, is_read, created_at)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_id INT NULL,
  action VARCHAR(60) NOT NULL,
  entity VARCHAR(40) NULL,
  entity_id VARCHAR(40) NULL,
  data TEXT NULL,
  payload TEXT NULL,
  prev_hash CHAR(64) NULL,
  curr_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;