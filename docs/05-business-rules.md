# FoodLoop — Business Rules Specification

## Document Information

| Property | Details |
|---|---|
| Project Name | FoodLoop |
| Document Type | Business Rules Specification |
| Version | 0.1 |
| Status | Reviewed Draft |
| Application Type | Mobile-first responsive full-stack web application |
| Development Methodology | Agile-inspired development |
| Related Documents | 01-project-overview.md, 02-functional-requirements.md, 03-non-functional-requirements.md, 04-roles-and-permissions.md |

## 1. Purpose

This document defines the business rules, operational constraints, validation conditions and state transitions governing FoodLoop.

The specification establishes consistent behaviour across food listing management, partial quantity claiming, inventory management, pickup verification, collection processing, cancellation, expiry and impact reporting.

Business rules shall guide database design, backend service implementation, frontend validation, API development and automated testing.

## 2. Business Rule Identification

Each business rule is assigned a unique identifier using the BR-XXX format.

Business rule identifiers shall support traceability between functional requirements, implementation tasks, acceptance criteria and automated tests.

The backend shall serve as the authoritative source of business rule enforcement.

Frontend validation shall improve usability but shall not replace server-side validation.

## 3. Core Business Decisions

| Decision | Policy |
|---|---|
| Claiming model | Partial quantity claiming |
| Registered roles | Donor and Receiver |
| Account role policy | One primary role per account |
| Quantity measurement | Whole food portions |
| Reservation approval | Automatic when eligibility conditions are satisfied |
| Active claim limit | One active claim per receiver per listing |
| Collection model | Entire reserved quantity per claim |
| Collection method | Receiver pickup |
| Payment model | No payment required |
| Notification model | In-app notifications initially |
| Time management | UTC storage and local-time presentation |
| Impact measurement | Completed collections only |
| Operational environment | Simulated portfolio demonstration |

Partial quantity claiming is a confirmed product decision. Other operational policies remain proposed until approved during MVP planning.

## 4. Account and Authentication Rules

| ID | Business Rule |
|---|---|
| BR-001 | Each registered account shall have a unique normalized email address. |
| BR-002 | Each account shall have one supported primary role: DONOR or RECEIVER. |
| BR-003 | Registration shall require all mandatory account information to be valid. |
| BR-004 | Unsupported or unauthorized role assignments shall be rejected. |
| BR-005 | Users shall authenticate successfully before accessing protected functionality. |
| BR-006 | Users shall not modify their assigned role through standard profile operations. |
| BR-007 | Users shall access private records only when ownership or an authorized relationship can be established. |
| BR-008 | Logout shall invalidate the applicable authentication session according to the selected authentication architecture. |

## 5. Food Listing Creation Rules

| ID | Business Rule |
|---|---|
| BR-009 | Only authenticated donors shall create food listings. |
| BR-010 | Every food listing shall be associated with its creating donor account. |
| BR-011 | A listing shall contain a valid food name, description, category, quantity, pickup deadline and pickup location before publication. |
| BR-012 | Total food quantity shall be represented as a positive integer. |
| BR-013 | Food categories shall belong to the supported application category definitions. |
| BR-014 | Dietary information shall use supported classifications or an explicit unknown value where applicable. |
| BR-015 | Allergen and food-handling information shall be identified as donor-provided information. |
| BR-016 | Unknown allergen information shall not be represented as allergen-free. |
| BR-017 | The pickup deadline shall be later than the authoritative server time at publication. |
| BR-018 | Preparation or packaging timestamps, when supplied, shall not occur after the pickup deadline or represent future preparation of already available surplus food. |
| BR-019 | A newly published listing shall have an Active lifecycle status. |
| BR-020 | The initial available quantity shall equal the total published quantity. |
| BR-021 | Initial reserved, collected and unavailable quantities shall equal zero. |
| BR-022 | Invalid or incomplete listings shall not be published. |

## 6. Food Listing Modification Rules

| ID | Business Rule |
|---|---|
| BR-023 | Only the owning donor shall modify a food listing. |
| BR-024 | Only active and unexpired listings shall be eligible for standard modification. |
| BR-025 | A listing with no active claims or completed collections may be edited subject to normal validation rules. |
| BR-026 | The total quantity shall not be reduced below the combined reserved and collected quantities. |
| BR-027 | Quantity adjustments shall preserve the inventory invariant. |
| BR-028 | Critical food information, pickup location and pickup deadline shall not be modified while active claims exist under the proposed MVP policy. |
| BR-029 | Quantity changes shall not invalidate existing reservations or completed collections. |
| BR-030 | Completed, expired and cancelled listings shall not be reopened or modified through standard listing operations. |
| BR-031 | Historical collection records shall not be changed through listing modification operations. |
| BR-032 | Changes affecting inventory shall be validated and applied consistently with concurrent claim operations. |

When active claims exist, donors may update permitted non-critical information and adjust quantities only when existing reservations remain valid.

The final editable-field policy shall be defined during API design.

## 7. Food Discovery Rules

| ID | Business Rule |
|---|---|
| BR-033 | Standard food discovery shall display active, unexpired listings with available portions. |
| BR-034 | Completed, cancelled, expired and fully reserved listings shall be excluded from standard available-food results. |
| BR-035 | Receivers shall retain authorized access to relevant historical listing information through their own claims. |
| BR-036 | Search and filtering shall operate only on records the requesting user is authorized to access. |
| BR-037 | Dietary filtering shall use donor-provided information and shall not imply independent food-safety verification. |
| BR-038 | General pickup area information may be displayed during food discovery. |
| BR-039 | Detailed private pickup addresses shall be disclosed only to authorized collection participants. |
| BR-040 | Listing availability displayed by the frontend shall not guarantee successful reservation. Final availability shall be validated by the backend. |

## 8. Partial Quantity Claiming Rules

| ID | Business Rule |
|---|---|
| BR-041 | Only authenticated receivers shall create food claims. |
| BR-042 | A claim shall reference one receiver and one food listing. |
| BR-043 | A food listing may contain multiple claims belonging to different receivers. |
| BR-044 | Requested claim quantities shall be positive integers. |
| BR-045 | Requested quantities shall not exceed current available inventory. |
| BR-046 | A claim shall be permitted only when the associated listing is active and unexpired. |
| BR-047 | A receiver shall have no more than one active claim per listing under the proposed MVP policy. |
| BR-048 | Receivers shall acknowledge the provided food-handling and collection information before claiming. |
| BR-049 | Eligible claims shall be reserved automatically without a separate donor approval workflow. |
| BR-050 | A successful claim shall have a Reserved status. |
| BR-051 | A successful claim shall reduce available portions by the requested quantity. |
| BR-052 | A successful claim shall increase reserved portions by the requested quantity. |
| BR-053 | Claim creation and inventory reservation shall succeed or fail together. |
| BR-054 | Concurrent claims shall not cause overbooking or negative inventory. |
| BR-055 | Repeated submission of the same logical claim request shall not create duplicate reservations. |
| BR-056 | Failed claim requests shall not modify valid inventory or create incomplete claim records. |
| BR-057 | The system shall reject requests against listings with insufficient availability and provide an appropriate response. |
| BR-058 | A receiver may create a new claim after an earlier claim becomes terminal only when the listing remains eligible and the new request satisfies all applicable rules. |

## 9. Inventory Management Rules

### 9.1 Inventory Definitions

| Quantity | Definition |
|---|---|
| Total Portions | Current total quantity published by the donor |
| Available Portions | Portions eligible for new claims |
| Reserved Portions | Portions associated with active claims awaiting collection |
| Collected Portions | Portions associated with successfully completed collections |
| Unavailable Portions | Portions removed from active availability due to cancellation or expiry |

### 9.2 Inventory Invariant

The following relationship shall remain valid throughout all inventory operations:

Total Portions = Available Portions + Reserved Portions + Collected Portions + Unavailable Portions

All inventory quantities shall remain non-negative integers.

| ID | Business Rule |
|---|---|
| BR-059 | Inventory quantities shall remain consistent with the total published quantity. |
| BR-060 | Inventory quantities shall never become negative. |
| BR-061 | Inventory changes shall occur only through authorized business operations. |
| BR-062 | Claim creation shall transfer portions from available inventory to reserved inventory. |
| BR-063 | Successful collection shall transfer portions from reserved inventory to collected inventory. |
| BR-064 | Eligible claim cancellation shall transfer reserved portions back to available inventory when the listing remains active and unexpired. |
| BR-065 | Listing cancellation or expiry shall transfer remaining available and reserved portions to unavailable inventory. |
| BR-066 | Collected portions shall remain unchanged following listing cancellation or expiry. |
| BR-067 | Inventory quantities shall not be modified directly through unrestricted client requests. |
| BR-068 | Inventory operations shall preserve consistency during concurrent requests and database failures. |
| BR-069 | Quantity modifications shall update the total and corresponding available quantity consistently without altering valid reserved or collected quantities. |

Inventory values may be stored or derived from related records according to the final database design.

## 10. Listing Availability Rules

Availability states shall be derived from listing lifecycle status, deadline and inventory quantities.

| Availability State | Condition |
|---|---|
| Available | Listing is active and unexpired, and all portions are available. |
| Partially Reserved | Listing is active and unexpired, with available portions and some portions reserved or collected. |
| Fully Reserved | Listing is active and unexpired, available quantity is zero and reserved quantity is greater than zero. |
| Unavailable | Listing is completed, expired, cancelled or otherwise ineligible for new claims. |

| ID | Business Rule |
|---|---|
| BR-070 | Availability shall be determined using authoritative backend data. |
| BR-071 | Fully reserved listings shall not accept additional claims. |
| BR-072 | Fully reserved listings shall remain active while valid reservations await collection. |
| BR-073 | A listing shall transition to Completed when all published portions have been successfully collected. |
| BR-074 | Expired or cancelled listings shall not become available through subsequent claim cancellation. |
| BR-075 | Availability shall be recalculated following successful quantity, claim, cancellation and collection operations. |

## 11. Receiver Claim Cancellation Rules

| ID | Business Rule |
|---|---|
| BR-076 | Only the owning receiver shall initiate standard claim cancellation. |
| BR-077 | Only reserved, uncollected and unexpired claims shall be eligible for receiver cancellation. |
| BR-078 | Successful claim cancellation shall transition the claim to Cancelled. |
| BR-079 | Cancellation shall release the quantity associated with the claim. |
| BR-080 | Released portions shall return to available inventory only when the listing remains active and unexpired. |
| BR-081 | Cancelled claims shall not be reopened. |
| BR-082 | Cancellation shall invalidate the associated pickup code. |
| BR-083 | Repeated cancellation requests shall not release the same inventory more than once. |
| BR-084 | Completed or expired claims shall not be cancelled through standard receiver operations. |
| BR-085 | Cancellation and inventory updates shall be applied atomically. |

## 12. Donor Listing Cancellation Rules

| ID | Business Rule |
|---|---|
| BR-086 | Only the owning donor shall initiate listing cancellation. |
| BR-087 | Only active and unexpired listings shall be eligible for donor cancellation. |
| BR-088 | Successful listing cancellation shall transition the listing to Cancelled. |
| BR-089 | Active claims associated with a cancelled listing shall transition to Cancelled. |
| BR-090 | Pickup codes associated with cancelled claims shall become invalid. |
| BR-091 | Remaining available and reserved quantities shall become unavailable. |
| BR-092 | Previously completed collections shall remain unchanged. |
| BR-093 | Affected receivers shall receive relevant cancellation information when notification functionality is implemented. |
| BR-094 | Listing cancellation and associated inventory and claim changes shall be applied atomically. |
| BR-095 | Cancelled listings shall remain accessible through authorized historical records. |

## 13. Pickup Verification Rules

| ID | Business Rule |
|---|---|
| BR-096 | Every successful claim shall have an associated secure pickup code. |
| BR-097 | Pickup codes shall be generated using a cryptographically secure mechanism. |
| BR-098 | Pickup codes shall be associated with individual claims rather than entire food listings. |
| BR-099 | Only the owning receiver shall retrieve the pickup code through an authorized operation. |
| BR-100 | Only the donor owning the associated listing shall verify the pickup code. |
| BR-101 | Pickup verification shall require an active, reserved and unexpired claim. |
| BR-102 | Pickup verification shall require the associated listing to remain eligible for collection. |
| BR-103 | Pickup codes shall expire no later than the associated claim's collection deadline. |
| BR-104 | Incorrect, expired, cancelled or previously consumed pickup codes shall not authorize collection. |
| BR-105 | Repeated unsuccessful verification attempts shall be restricted through appropriate security controls. |
| BR-106 | Pickup codes shall not be included in application logs, public responses or unrestricted donor-facing records. |
| BR-107 | Successful collection confirmation shall invalidate the associated pickup code. |
| BR-108 | Pickup verification shall not authorize unrelated claims or operations. |
| BR-109 | Collection confirmation shall revalidate claim eligibility and verification authorization before applying inventory changes. |

The final pickup code format, secure storage strategy, verification lifetime and attempt limits shall be established during system design.

## 14. Collection Completion Rules

| ID | Business Rule |
|---|---|
| BR-110 | Only an authorized donor shall confirm a collection associated with an owned listing. |
| BR-111 | Collection confirmation shall require valid pickup verification. |
| BR-112 | Only reserved and unexpired claims shall be eligible for collection confirmation. |
| BR-113 | The initial release shall support collection of the entire reserved quantity associated with a claim. |
| BR-114 | Successful collection shall transition the claim to Collected. |
| BR-115 | The reserved quantity shall decrease by the collected claim quantity. |
| BR-116 | The collected quantity shall increase by the collected claim quantity. |
| BR-117 | Collection completion shall record the relevant claim reference, quantity and completion timestamp. |
| BR-118 | Repeated collection confirmation shall not create duplicate records or inventory changes. |
| BR-119 | Collection confirmation and related inventory changes shall be applied atomically. |
| BR-120 | A listing shall transition to Completed when its collected quantity equals its total quantity. |
| BR-121 | Collected claims shall not be reopened or cancelled through standard user operations. |
| BR-122 | Failed collection confirmation shall not produce a successful collection record or modify valid inventory. |

## 15. Expiry and Time Management Rules

| ID | Business Rule |
|---|---|
| BR-123 | All deadline-sensitive operations shall use authoritative server-side time. |
| BR-124 | Application timestamps shall be stored consistently in UTC. |
| BR-125 | User-facing timestamps shall be presented using the applicable local time zone. |
| BR-126 | A listing shall become ineligible for new claims when the current server time reaches or exceeds its pickup deadline. |
| BR-127 | Reserved claims shall inherit the applicable collection deadline from their listing. |
| BR-128 | Uncollected reserved claims shall become Expired when their collection deadline is reached. |
| BR-129 | Active listings with remaining uncollected portions shall transition to Expired when their pickup deadline is reached. |
| BR-130 | Expiry shall invalidate associated active pickup codes. |
| BR-131 | Expired available and reserved portions shall become unavailable. |
| BR-132 | Previously completed collections shall remain unchanged following expiry. |
| BR-133 | Deadline-sensitive requests shall be rejected after expiry even when a scheduled status-update process has not yet executed. |
| BR-134 | Expiry processing shall be safe to execute repeatedly without duplicate inventory changes. |
| BR-135 | Completed and cancelled listings shall not be overwritten by subsequent expiry processing. |
| BR-136 | Concurrent expiry, cancellation and collection operations shall preserve consistent terminal states and inventory quantities. |

The initial implementation may combine request-time expiry validation with scheduled background processing.

The exact scheduling mechanism shall be finalized during backend architecture design.

## 16. Status Transition Rules

### 16.1 Food Listing Lifecycle

| Current Status | Operation or Condition | Resulting Status |
|---|---|---|
| New listing | Successful publication | Active |
| Active | Partial claim created | Active |
| Active | All remaining portions reserved | Active |
| Active | Eligible claim cancelled | Active |
| Active | Partial collection completed | Active |
| Active | All published portions collected | Completed |
| Active | Pickup deadline reached with uncollected portions | Expired |
| Active | Authorized listing cancellation | Cancelled |

Completed, Expired and Cancelled shall be terminal listing states.

### 16.2 Claim Lifecycle

| Current Status | Operation or Condition | Resulting Status |
|---|---|---|
| New claim | Successful reservation | Reserved |
| Reserved | Valid pickup verification without final confirmation | Reserved |
| Reserved | Successful collection confirmation | Collected |
| Reserved | Eligible receiver cancellation | Cancelled |
| Reserved | Associated listing cancelled | Cancelled |
| Reserved | Collection deadline reached | Expired |

Collected, Cancelled and Expired shall be terminal claim states.

### 16.3 Invalid Status Transitions

| ID | Business Rule |
|---|---|
| BR-137 | Terminal listing states shall not transition back to Active. |
| BR-138 | Terminal claim states shall not transition back to Reserved. |
| BR-139 | Cancelled or expired claims shall not transition to Collected. |
| BR-140 | Collected claims shall not transition to Cancelled or Expired. |
| BR-141 | Status changes shall occur through authorized business operations rather than unrestricted status updates. |
| BR-142 | Invalid status transitions shall be rejected without modifying existing valid records. |

## 17. Notification Rules

| ID | Business Rule |
|---|---|
| BR-143 | Notifications shall be associated with an intended recipient account. |
| BR-144 | A successful claim may generate a donor notification and receiver confirmation notification. |
| BR-145 | Listing cancellation shall notify affected receivers when notification functionality is implemented. |
| BR-146 | Receiver claim cancellation shall notify the associated donor when notification functionality is implemented. |
| BR-147 | Successful collection may generate notifications for the associated donor and receiver. |
| BR-148 | Notification generation shall be based on successfully committed business events. |
| BR-149 | Failed or rolled-back operations shall not generate false success notifications. |
| BR-150 | Notification delivery failure shall not reverse an already committed valid reservation or collection. |
| BR-151 | Users shall access only notifications associated with their own accounts. |
| BR-152 | Notification retries shall not generate unnecessary duplicate notifications. |
| BR-153 | Notifications shall not contain passwords, authentication secrets or pickup codes. |

Notification delivery shall initially occur through the application.

Advanced reminders, external messaging and push notification delivery remain subject to MVP prioritization.

## 18. Impact Calculation Rules

| ID | Business Rule |
|---|---|
| BR-154 | Redistribution impact shall be calculated from successfully completed collections. |
| BR-155 | Reserved portions shall not be counted as successfully redistributed portions. |
| BR-156 | Cancelled, expired and uncollected portions shall be excluded from completed redistribution statistics. |
| BR-157 | Donor impact shall include completed collections associated with the donor's own listings. |
| BR-158 | Receiver impact shall include completed claims associated with the receiver's own account. |
| BR-159 | Public impact statistics shall aggregate completed collection quantities without double-counting donor and receiver totals. |
| BR-160 | Each completed collection shall contribute to aggregate impact only once. |
| BR-161 | Estimated food weight shall be calculated only when sufficient weight or conversion information is available. |
| BR-162 | Derived weight and environmental impact values shall be clearly identified as estimates. |
| BR-163 | Portion counts shall not be presented as verified numbers of unique people fed. |
| BR-164 | Impact reporting shall not expose unauthorized personal information. |
| BR-165 | Historical completed collection records shall remain included in impact statistics after the associated listing expires or is cancelled. |

## 19. Data Integrity and Record Management Rules

| ID | Business Rule |
|---|---|
| BR-166 | Each food listing shall reference a valid donor account. |
| BR-167 | Each claim shall reference a valid receiver account and food listing. |
| BR-168 | Each completed collection shall reference one valid completed claim. |
| BR-169 | A claim shall not have more than one successful collection record. |
| BR-170 | Database constraints and backend validation shall protect required relationships and uniqueness conditions. |
| BR-171 | Standard cancellation operations shall preserve historical records rather than permanently deleting them. |
| BR-172 | Significant listing, claim and inventory transitions shall be recorded for operational traceability. |
| BR-173 | Audit records shall not contain unnecessary personal information or sensitive credentials. |
| BR-174 | Sensitive account information shall be excluded from unauthorized API responses. |
| BR-175 | Inventory, claim and collection operations shall maintain consistency when failures occur. |

Permanent data deletion, retention and account erasure policies shall be addressed separately during privacy and system design planning.

## 20. Inventory Operation Decision Table

| Operation | Available | Reserved | Collected | Unavailable |
|---|---|---|---|---|
| Publish listing | Set to total | 0 | 0 | 0 |
| Create valid claim | Decrease | Increase | Unchanged | Unchanged |
| Cancel eligible claim | Increase | Decrease | Unchanged | Unchanged |
| Complete collection | Unchanged | Decrease | Increase | Unchanged |
| Cancel listing | Set to 0 | Set to 0 | Unchanged | Increase by remaining available and reserved quantities |
| Expire listing | Set to 0 | Set to 0 | Unchanged | Increase by remaining available and reserved quantities |
| Reject invalid request | Unchanged | Unchanged | Unchanged | Unchanged |

Claim cancellation restores availability only when the associated listing remains active and unexpired.

Expiry and listing cancellation shall preserve completed collections.

## 21. Example Business Scenarios

### 21.1 Successful Partial Quantity Claim

A donor publishes 40 portions.

Receiver A claims 15 portions.

Expected result:

- Available portions: 25.
- Reserved portions: 15.
- Collected portions: 0.
- Unavailable portions: 0.
- Claim status: Reserved.
- Listing status: Active.

### 21.2 Multiple Receiver Claims

Receiver B claims an additional 10 portions.

Expected result:

- Available portions: 15.
- Reserved portions: 25.
- Collected portions: 0.
- Unavailable portions: 0.
- Both claims remain Reserved.

### 21.3 Concurrent Overbooking Prevention

A listing has 15 available portions.

Two receivers concurrently request 10 portions each.

Expected result:

- At most one request successfully reserves 10 portions.
- The other request is rejected because insufficient portions remain.
- Available quantity remains non-negative.
- No incomplete claim record is created.

### 21.4 Successful Collection

Receiver A collects the reserved 15 portions.

Expected result:

- Available portions: 15.
- Reserved portions: 10.
- Collected portions: 15.
- Unavailable portions: 0.
- Receiver A's claim becomes Collected.
- Receiver A's pickup code becomes invalid.
- Listing remains Active.

### 21.5 Eligible Claim Cancellation

Receiver B cancels the remaining 10-portion reservation before expiry.

Expected result:

- Available portions: 25.
- Reserved portions: 0.
- Collected portions: 15.
- Unavailable portions: 0.
- Receiver B's claim becomes Cancelled.
- Receiver B's pickup code becomes invalid.

### 21.6 Listing Expiry

The pickup deadline passes before the remaining 25 portions are collected.

Expected result:

- Available portions: 0.
- Reserved portions: 0.
- Collected portions: 15.
- Unavailable portions: 25.
- Listing status: Expired.
- Total published quantity remains 40.

### 21.7 Listing Cancellation with Active Claims

A listing contains 15 available portions, 10 reserved portions and 15 collected portions.

The owning donor cancels the listing before expiry.

Expected result:

- Available portions: 0.
- Reserved portions: 0.
- Collected portions: 15.
- Unavailable portions: 25.
- Active claims become Cancelled.
- Associated active pickup codes become invalid.
- Previously completed collections remain unchanged.

### 21.8 Duplicate Collection Confirmation

An already collected claim receives another collection confirmation request.

Expected result:

- No additional collection record is created.
- Inventory quantities remain unchanged.
- The system returns an appropriate already-processed response or conflict response according to the final API contract.

### 21.9 Database Failure During Reservation

Inventory reservation succeeds internally, but claim record creation fails before the transaction commits.

Expected result:

- The complete transaction is rolled back.
- Available inventory remains unchanged.
- No incomplete claim is retained.
- No successful claim notification is generated.

## 22. Business Rule Enforcement Strategy

| Application Layer | Responsibility |
|---|---|
| Frontend | Input validation, eligibility feedback, user guidance and appropriate interface states |
| API middleware | Authentication, role authorization and request validation |
| Service layer | Business rule enforcement, resource authorization and status transition management |
| Database layer | Transactions, relationships, uniqueness constraints and data integrity |
| Background processing | Expiry updates and scheduled notifications when implemented |
| Testing layer | Verification of valid operations, invalid operations, failures and concurrent requests |

Critical business rules shall be enforced on the backend.

Frontend controls shall not be treated as authoritative security or inventory controls.

## 23. Business Rule Verification Strategy

| Test ID | Scenario | Related Business Rules |
|---|---|---|
| BRT-001 | Publish a valid food listing | BR-009 to BR-022 |
| BRT-002 | Reject invalid listing quantity | BR-012, BR-022 |
| BRT-003 | Reject invalid pickup deadline | BR-017, BR-022 |
| BRT-004 | Prevent unauthorized listing modification | BR-023 |
| BRT-005 | Prevent quantity reduction below existing reservations and collections | BR-026, BR-027 |
| BRT-006 | Create a successful partial quantity claim | BR-041 to BR-053 |
| BRT-007 | Reject zero, negative or fractional claim quantities | BR-044 |
| BRT-008 | Reject a claim exceeding availability | BR-045, BR-057 |
| BRT-009 | Prevent concurrent overbooking | BR-054, BR-068 |
| BRT-010 | Prevent duplicate active claims | BR-047 |
| BRT-011 | Prevent duplicate request processing | BR-055 |
| BRT-012 | Verify transaction rollback | BR-053, BR-056 |
| BRT-013 | Restore inventory following eligible claim cancellation | BR-076 to BR-085 |
| BRT-014 | Cancel a listing containing active claims | BR-086 to BR-095 |
| BRT-015 | Reject invalid or expired pickup verification | BR-101 to BR-105 |
| BRT-016 | Prevent unauthorized pickup verification | BR-099, BR-100 |
| BRT-017 | Complete a valid collection | BR-110 to BR-122 |
| BRT-018 | Prevent duplicate collection confirmation | BR-118 |
| BRT-019 | Process listing and claim expiry | BR-123 to BR-136 |
| BRT-020 | Reject invalid status transitions | BR-137 to BR-142 |
| BRT-021 | Preserve completed records after listing cancellation | BR-092, BR-165 |
| BRT-022 | Prevent false success notifications | BR-148, BR-149 |
| BRT-023 | Calculate impact from completed collections only | BR-154 to BR-160 |
| BRT-024 | Preserve inventory during concurrent cancellation and collection | BR-068, BR-085, BR-119, BR-136 |

Test scenarios shall be expanded into detailed acceptance criteria and automated tests during subsequent development phases.

## 24. Requirement Traceability

| Business Area | Related Requirements |
|---|---|
| Account and role management | FR-003 to FR-010, FR-101 |
| Food listing creation | FR-012 to FR-018, FR-089 |
| Listing modification | FR-020, FR-092, FR-093 |
| Food discovery | FR-029 to FR-036 |
| Partial quantity claiming | FR-037 to FR-040, FR-048 to FR-053 |
| Inventory consistency | FR-055, FR-061, NFR-030 to NFR-035 |
| Claim cancellation | FR-043, FR-054, FR-097 |
| Listing cancellation | FR-021, FR-097 |
| Pickup verification | FR-024, FR-040, FR-056, FR-057, FR-094, FR-095 |
| Collection completion | FR-025, FR-058, FR-059, FR-096 |
| Expiry management | FR-050, FR-060, NFR-036 |
| Status transitions | FR-102 |
| Duplicate request protection | FR-090, NFR-033, NFR-034 |
| Notifications | FR-068 to FR-075 |
| Impact reporting | FR-076 to FR-081 |
| Operational traceability | FR-099, NFR-088 |
| Food information transparency | FR-103 |

## 25. AI-Assisted Business Rule Review

AI-assisted tools may support business rule analysis, edge-case identification, state transition review, inventory consistency evaluation and automated test planning.

AI-generated recommendations shall be reviewed against approved product requirements and existing business decisions.

AI tools shall not independently introduce new business policies or modify established rules without developer approval.

The developer shall remain responsible for verifying implementation behaviour through controlled tests and maintaining accurate project documentation.

## 26. Operational Limitations

FoodLoop is an independent software engineering portfolio application using simulated demonstration data.

The application does not provide independent food-safety certification, commercial food inspection, emergency food distribution services or guaranteed real-world collection arrangements.

Donor-provided food information shall not be treated as independently verified.

Real-world operation would require additional food-safety procedures, identity verification, moderation, incident handling, legal assessment and operational safeguards.

## 27. Pending Decisions

The following details shall be finalized during MVP planning and system design:

- Exact mandatory listing and registration fields.
- Final supported food categories and dietary classifications.
- Maximum permitted listing and claim quantities.
- Final editable-field restrictions for listings with active claims.
- Pickup code format and secure storage strategy.
- Pickup verification lifetime and confirmation mechanism.
- Verification attempt limits.
- Idempotency key generation and retention policy.
- Database transaction and concurrency control strategy.
- Expiry processing frequency and scheduling mechanism.
- Notification delivery reliability strategy.
- Location and private address disclosure details.
- Data retention and account deletion policies.

The proposed operational policies shall be reviewed before implementation.

## 28. Document Revision History

| Version | Description |
|---|---|
| 0.1 | Initial business rules specification covering account management, listing creation, partial quantity claims, inventory consistency, cancellation, pickup verification, collection completion, expiry, notifications, impact reporting and status transitions. |
