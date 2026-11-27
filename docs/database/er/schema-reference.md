# ER schema reference

Generated from local Docker schema metadata, checked against migrations 000-010. No domain rows or secret values are included.

PK = primary key; UQ = single-column unique key; FK = enforced SQL foreign key; EXT = external logical identifier (not an FK); GEN = generated column. Nullable fields are marked YES. MySQL reports BOOLEAN as tinyint(1).

## auth_db.refresh_tokens

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| user_id | char(36) | NO | FK |  |
| token_hash | char(64) | NO | UQ |  |
| family_id | char(36) | NO |  |  |
| expires_at | datetime(3) | NO |  |  |
| revoked_at | datetime(3) | YES |  |  |
| replaced_by_token_id | char(36) | YES | FK |  |
| reuse_detected_at | datetime(3) | YES |  |  |
| created_by_ip | varchar(45) | YES |  |  |
| revoked_by_ip | varchar(45) | YES |  |  |
| user_agent | varchar(500) | YES |  |  |
| created_at | datetime(3) | NO |  |  |

Indexes: fk_refresh_tokens_replacement (replaced_by_token_id); idx_refresh_tokens_family (family_id); idx_refresh_tokens_user_expiry (user_id, expires_at); PRIMARY (id); uq_refresh_tokens_hash (token_hash).

- fk_refresh_tokens_replacement: replaced_by_token_id -> auth_db.refresh_tokens.id; DELETE SET NULL; UPDATE NO ACTION.
- fk_refresh_tokens_user: user_id -> auth_db.users.id; DELETE CASCADE; UPDATE NO ACTION.

## auth_db.roles

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| code | varchar(40) | NO | UQ |  |
| display_name | varchar(100) | NO |  |  |
| description | varchar(255) | YES |  |  |
| created_at | datetime(3) | NO |  |  |

Indexes: PRIMARY (id); uq_roles_code (code).


## auth_db.schema_migrations

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| version | varchar(100) | NO | PK |  |
| applied_at | datetime(3) | NO |  |  |

Indexes: PRIMARY (version).


## auth_db.users

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| role_id | char(36) | NO | FK |  |
| email | varchar(254) | NO | UQ |  |
| password_hash | varchar(255) | NO |  |  |
| display_name | varchar(150) | NO |  |  |
| phone_number | varchar(30) | YES |  |  |
| status | varchar(20) | NO |  |  |
| email_verified_at | datetime(3) | YES |  |  |
| last_login_at | datetime(3) | YES |  |  |
| password_changed_at | datetime(3) | YES |  |  |
| token_version | int unsigned | NO |  |  |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: idx_users_role_status (role_id, status); PRIMARY (id); uq_users_email (email).

- fk_users_role: role_id -> auth_db.roles.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.ai_recommendations

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | FK |  |
| provider | varchar(50) | NO |  |  |
| model_name | varchar(100) | NO |  |  |
| prompt_version | varchar(50) | NO |  |  |
| recommended_category_id | char(36) | YES | EXT | External department_db category identifier |
| confidence | decimal(5,4) | YES |  |  |
| is_ambiguous | tinyint(1) | NO |  |  |
| explanation | text | YES |  |  |
| validation_status | varchar(20) | NO |  |  |
| failure_code | varchar(100) | YES |  |  |
| raw_response | json | YES |  | Sanitized provider response; must contain no secrets |
| requested_at | datetime(3) | NO |  |  |
| completed_at | datetime(3) | YES |  |  |
| created_at | datetime(3) | NO |  |  |

Indexes: idx_ai_recommendations_complaint_time (complaint_id, created_at); idx_ai_recommendations_validation (validation_status, created_at); PRIMARY (id).

- fk_ai_recommendations_complaint: complaint_id -> complaint_db.complaints.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.assignment_history

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | FK |  |
| previous_department_id | char(36) | YES | EXT | External department_db identifier |
| new_department_id | char(36) | NO | EXT | External department_db identifier |
| changed_by_user_id | char(36) | NO | EXT | External auth_db user identifier |
| source | varchar(30) | NO |  |  |
| reason | varchar(1000) | YES |  |  |
| changed_at | datetime(3) | NO |  |  |

Indexes: idx_assignment_history_complaint_time (complaint_id, changed_at); idx_assignment_history_new_department (new_department_id, changed_at); PRIMARY (id).

- fk_assignment_history_complaint: complaint_id -> complaint_db.complaints.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.classification_reviews

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | FK |  |
| recommendation_id | char(36) | YES | FK |  |
| reviewed_by_user_id | char(36) | NO | EXT | External auth_db Administrator identifier |
| decision | varchar(20) | NO |  |  |
| previous_category_id | char(36) | YES | EXT | External department_db category identifier |
| final_category_id | char(36) | NO | EXT | External department_db category identifier |
| was_overridden | tinyint(1) | NO |  |  |
| reason | varchar(1000) | YES |  |  |
| created_at | datetime(3) | NO |  |  |

Indexes: fk_classification_reviews_recommendation (recommendation_id); idx_classification_reviews_complaint_time (complaint_id, created_at); idx_classification_reviews_reviewer_time (reviewed_by_user_id, created_at); PRIMARY (id).

- fk_classification_reviews_complaint: complaint_id -> complaint_db.complaints.id; DELETE RESTRICT; UPDATE NO ACTION.
- fk_classification_reviews_recommendation: recommendation_id -> complaint_db.ai_recommendations.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.complaint_actions

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | FK |  |
| actor_user_id | char(36) | NO | EXT | External auth_db user identifier |
| actor_department_id | char(36) | YES | EXT | External department_db identifier |
| action_type | varchar(50) | NO |  |  |
| note | text | NO |  |  |
| visibility | varchar(20) | NO |  |  |
| created_at | datetime(3) | NO |  |  |

Indexes: idx_actions_complaint_time (complaint_id, created_at); idx_actions_department_time (actor_department_id, created_at); PRIMARY (id).

- fk_actions_complaint: complaint_id -> complaint_db.complaints.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.complaint_attachments

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | FK |  |
| uploaded_by_user_id | char(36) | NO | EXT | External auth_db user identifier |
| original_filename | varchar(255) | NO |  |  |
| storage_key | varchar(500) | NO | UQ |  |
| media_type | varchar(150) | NO |  |  |
| size_bytes | bigint unsigned | NO |  |  |
| checksum_sha256 | char(64) | NO |  |  |
| scan_status | varchar(20) | NO |  |  |
| is_active | tinyint(1) | NO |  |  |
| created_at | datetime(3) | NO |  |  |

Indexes: idx_attachments_complaint_active (complaint_id, is_active); PRIMARY (id); uq_attachments_storage_key (storage_key).

- fk_attachments_complaint: complaint_id -> complaint_db.complaints.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.complaint_status_history

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | FK |  |
| previous_status | varchar(30) | YES |  |  |
| new_status | varchar(30) | NO |  |  |
| changed_by_user_id | char(36) | NO | EXT | External auth_db user identifier |
| reason | varchar(1000) | YES |  |  |
| changed_at | datetime(3) | NO |  |  |

Indexes: idx_status_history_complaint_time (complaint_id, changed_at); PRIMARY (id).

- fk_status_history_complaint: complaint_id -> complaint_db.complaints.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.complaints

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| reference_number | varchar(30) | NO | UQ |  |
| citizen_user_id | char(36) | NO | EXT | External auth_db user identifier |
| category_id | char(36) | YES | EXT | External department_db category identifier |
| assigned_department_id | char(36) | YES | EXT | External department_db identifier |
| title | varchar(200) | NO |  |  |
| description | text | NO |  |  |
| priority | varchar(20) | NO |  |  |
| status | varchar(30) | NO |  |  |
| classification_state | varchar(30) | NO |  |  |
| classification_review_required | tinyint(1) | NO |  |  |
| version | int unsigned | NO |  |  |
| submitted_at | datetime(3) | NO |  |  |
| resolved_at | datetime(3) | YES |  |  |
| closed_at | datetime(3) | YES |  |  |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: idx_complaints_category_created (category_id, created_at); idx_complaints_citizen_created (citizen_user_id, created_at); idx_complaints_department_status (assigned_department_id, status); idx_complaints_review_required (classification_review_required, created_at); idx_complaints_status_created (status, created_at); PRIMARY (id); uq_complaints_reference (reference_number).


## complaint_db.information_requests

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | FK |  |
| requested_by_user_id | char(36) | NO | EXT | External auth_db user identifier |
| request_text | text | NO |  |  |
| status | varchar(20) | NO |  |  |
| response_text | text | YES |  |  |
| responded_by_user_id | char(36) | YES | EXT | External auth_db citizen identifier |
| requested_at | datetime(3) | NO |  |  |
| responded_at | datetime(3) | YES |  |  |
| closed_at | datetime(3) | YES |  |  |

Indexes: idx_information_requests_complaint_status (complaint_id, status); PRIMARY (id).

- fk_information_requests_complaint: complaint_id -> complaint_db.complaints.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.reassignment_requests

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | FK |  |
| requested_by_user_id | char(36) | NO | EXT | External auth_db department-account identifier |
| from_department_id | char(36) | NO | EXT | External department_db identifier |
| suggested_department_id | char(36) | YES | EXT | External department_db identifier |
| approved_department_id | char(36) | YES | EXT | External department_db identifier approved by the Administrator |
| reason | varchar(1000) | NO |  |  |
| status | varchar(20) | NO |  |  |
| decided_by_user_id | char(36) | YES | EXT | External auth_db administrator identifier |
| decision_reason | varchar(1000) | YES |  |  |
| created_at | datetime(3) | NO |  |  |
| decided_at | datetime(3) | YES |  |  |
| pending_complaint_id | char(36) | YES | UQ, GEN | (case when (`status` = _utf8mb4\'PENDING\') then `complaint_id` else NULL end) |

Indexes: idx_reassignment_approved_department (approved_department_id, decided_at); idx_reassignment_complaint_time (complaint_id, created_at); idx_reassignment_from_department (from_department_id, status); idx_reassignment_status_time (status, created_at); PRIMARY (id); uq_reassignment_pending_complaint (pending_complaint_id).

- fk_reassignment_complaint: complaint_id -> complaint_db.complaints.id; DELETE RESTRICT; UPDATE NO ACTION.

## complaint_db.schema_migrations

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| version | varchar(100) | NO | PK |  |
| applied_at | datetime(3) | NO |  |  |

Indexes: PRIMARY (version).


## department_db.categories

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| code | varchar(60) | NO | UQ |  |
| name | varchar(120) | NO | UQ |  |
| description | text | YES |  |  |
| is_active | tinyint(1) | NO |  |  |
| created_by_user_id | char(36) | YES | EXT | External auth_db user identifier |
| updated_by_user_id | char(36) | YES | EXT | External auth_db user identifier |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: idx_categories_active (is_active); PRIMARY (id); uq_categories_code (code); uq_categories_name (name).


## department_db.category_department_mappings

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| category_id | char(36) | NO | UQ, FK |  |
| department_id | char(36) | NO | FK |  |
| effective_from | datetime(3) | NO |  |  |
| is_active | tinyint(1) | NO |  |  |
| created_by_user_id | char(36) | YES | EXT | External auth_db administrator identifier |
| updated_by_user_id | char(36) | YES | EXT | External auth_db administrator identifier |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: idx_category_mapping_department_active (department_id, is_active); PRIMARY (id); uq_category_mapping_category (category_id).

- fk_category_mapping_category: category_id -> department_db.categories.id; DELETE RESTRICT; UPDATE NO ACTION.
- fk_category_mapping_department: department_id -> department_db.departments.id; DELETE RESTRICT; UPDATE NO ACTION.

## department_db.department_account_mappings

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| user_id | char(36) | NO | UQ, EXT | External auth_db user identifier |
| department_id | char(36) | NO | UQ, FK |  |
| is_active | tinyint(1) | NO |  |  |
| assigned_by_user_id | char(36) | NO | EXT | External auth_db administrator identifier |
| assigned_at | datetime(3) | NO |  |  |
| deactivated_at | datetime(3) | YES |  |  |

Indexes: idx_department_accounts_department_active (department_id, is_active); PRIMARY (id); uq_department_account_department (department_id); uq_department_account_user (user_id).

- fk_department_account_department: department_id -> department_db.departments.id; DELETE RESTRICT; UPDATE NO ACTION.

## department_db.departments

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| code | varchar(60) | NO | UQ |  |
| name | varchar(150) | NO | UQ |  |
| description | text | YES |  |  |
| is_active | tinyint(1) | NO |  |  |
| created_by_user_id | char(36) | YES | EXT | External auth_db user identifier |
| updated_by_user_id | char(36) | YES | EXT | External auth_db user identifier |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: idx_departments_active (is_active); PRIMARY (id); uq_departments_code (code); uq_departments_name (name).


## department_db.schema_migrations

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| version | varchar(100) | NO | PK |  |
| applied_at | datetime(3) | NO |  |  |

Indexes: PRIMARY (version).


## gis_db.complaint_locations

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| complaint_id | char(36) | NO | UQ, EXT | External complaint_db identifier |
| location | point | NO |  |  |
| address_text | varchar(500) | YES |  |  |
| location_description | varchar(500) | YES |  |  |
| accuracy_meters | decimal(10,2) | YES |  |  |
| source | varchar(30) | NO |  |  |
| created_by_user_id | char(36) | NO | EXT | External auth_db user identifier |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: idx_complaint_locations_created (created_at); PRIMARY (id); spx_complaint_locations_location (location); uq_complaint_locations_complaint (complaint_id).


## gis_db.geographical_areas

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| code | varchar(60) | NO | UQ |  |
| name | varchar(150) | NO |  |  |
| area_type | varchar(50) | NO |  |  |
| boundary | multipolygon | NO |  |  |
| is_active | tinyint(1) | NO |  |  |
| source_reference | varchar(500) | YES |  |  |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: idx_geographical_areas_type_active (area_type, is_active); PRIMARY (id); spx_geographical_areas_boundary (boundary); uq_geographical_areas_code (code).


## gis_db.schema_migrations

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| version | varchar(100) | NO | PK |  |
| applied_at | datetime(3) | NO |  |  |

Indexes: PRIMARY (version).


## notification_db.notification_dispatch_failures

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| event_type | varchar(80) | NO |  |  |
| aggregate_id | char(36) | NO | EXT | External owning-service aggregate identifier |
| failure_code | varchar(100) | NO |  |  |
| request_id | varchar(100) | YES |  |  |
| failed_at | datetime(3) | NO |  |  |
| resolved_at | datetime(3) | YES |  |  |

Indexes: idx_notification_failures_aggregate (aggregate_id, failed_at); idx_notification_failures_event_time (event_type, failed_at); idx_notification_failures_unresolved (resolved_at, failed_at); PRIMARY (id).


## notification_db.notification_preferences

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| user_id | char(36) | NO | UQ, EXT | External auth_db user identifier |
| in_app_enabled | tinyint(1) | NO |  |  |
| email_enabled | tinyint(1) | NO |  |  |
| sms_enabled | tinyint(1) | NO |  |  |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: PRIMARY (id); uq_notification_preferences_user (user_id).


## notification_db.notifications

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| recipient_user_id | char(36) | NO | EXT | External auth_db user identifier |
| complaint_id | char(36) | YES | EXT | External complaint_db identifier |
| event_type | varchar(80) | NO |  |  |
| deduplication_key | varchar(255) | YES | UQ |  |
| title | varchar(200) | NO |  |  |
| message | text | NO |  |  |
| metadata | json | YES |  |  |
| read_at | datetime(3) | YES |  |  |
| created_at | datetime(3) | NO |  |  |

Indexes: idx_notifications_complaint (complaint_id, created_at); idx_notifications_event_time (event_type, created_at); idx_notifications_recipient_read (recipient_user_id, read_at, created_at); PRIMARY (id); uq_notifications_deduplication_key (deduplication_key).


## notification_db.schema_migrations

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| version | varchar(100) | NO | PK |  |
| applied_at | datetime(3) | NO |  |  |

Indexes: PRIMARY (version).


## reporting_db.analytics_cache

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| cache_key | varchar(255) | NO | PK |  |
| scope_type | varchar(30) | NO |  |  |
| scope_id | char(36) | YES | EXT | External scope identifier, such as a department UUID |
| payload | json | NO |  |  |
| source_watermark | datetime(3) | YES |  |  |
| expires_at | datetime(3) | NO |  |  |
| created_at | datetime(3) | NO |  |  |
| updated_at | datetime(3) | NO |  |  |

Indexes: idx_analytics_cache_expiry (expires_at); idx_analytics_cache_scope (scope_type, scope_id); PRIMARY (cache_key).


## reporting_db.report_snapshots

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| id | char(36) | NO | PK |  |
| report_type | varchar(80) | NO |  |  |
| scope_type | varchar(30) | NO |  |  |
| scope_id | char(36) | YES | EXT | External scope identifier, such as a department UUID |
| period_start | datetime(3) | NO |  |  |
| period_end | datetime(3) | NO |  |  |
| filters | json | YES |  |  |
| payload | json | NO |  |  |
| generated_by_user_id | char(36) | YES | EXT | External auth_db user identifier; null for scheduled generation |
| generated_at | datetime(3) | NO |  |  |

Indexes: idx_report_snapshots_scope (scope_type, scope_id, generated_at); idx_report_snapshots_type_period (report_type, period_start, period_end); PRIMARY (id).


## reporting_db.schema_migrations

| Column | SQL type | Nullable | Keys / reference | Notes |
| --- | --- | --- | --- | --- |
| version | varchar(100) | NO | PK |  |
| applied_at | datetime(3) | NO |  |  |

Indexes: PRIMARY (version).


