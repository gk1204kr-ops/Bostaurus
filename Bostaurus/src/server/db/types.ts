/* eslint-disable @typescript-eslint/no-explicit-any */
import DecimalBase from "decimal.js";
import type { Document } from "mongodb";

export class Decimal extends DecimalBase {
  constructor(value: DecimalBase.Value) {
    super(value);
  }

  toJSON(): string {
    return this.toString();
  }
}

export class MongoClientKnownRequestError extends Error {
  code: string;
  meta?: Record<string, unknown>;

  constructor(message: string, options: { code: string; meta?: Record<string, unknown> }) {
    super(message);
    this.name = "PrismaClientKnownRequestError";
    this.code = options.code;
    this.meta = options.meta;
  }
}

// Enum types matching domain schema
export type AccountType = "STAFF" | "CUSTOMER";
export type CustomerAccountTokenPurpose = "EMAIL_VERIFICATION" | "PASSWORD_RESET";
export type TestVersionStatus = "DRAFT" | "PUBLISHED" | "RETIRED";
export type ParameterResultType = "NUMERIC" | "TEXT" | "BOOLEAN" | "QUALITATIVE";
export type BookingStatus =
  | "DRAFT"
  | "AWAITING_PAYMENT"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED";
export type ShipmentFlow = "CUSTOMER_COURIER" | "BOSTAURUS_PICKUP";
export type ShipmentStatus =
  | "PICKUP_REQUESTED"
  | "PICKUP_SCHEDULED"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "RECEIVED"
  | "CANCELLED"
  | "EXCEPTION";
export type SampleStatus = "EXPECTED" | "RECEIVED" | "ACCEPTED" | "REJECTED";
export type SampleCondition = "ACCEPTABLE" | "DAMAGED" | "INSUFFICIENT" | "CONTAMINATED" | "OTHER";
export type LabTestStatus =
  | "QUEUED"
  | "IN_PROGRESS"
  | "RESULTS_ENTERED"
  | "SUBMITTED_FOR_REVIEW"
  | "COMPLETED"
  | "CANCELLED";
export type NumericQualifier = "LESS_THAN" | "GREATER_THAN";
export type ReportStatus = "DRAFT" | "AWAITING_VERIFICATION" | "VERIFIED" | "PUBLISHED";
export type ReportVersionStatus =
  | "AWAITING_VERIFICATION"
  | "VERIFIED"
  | "PUBLISHED"
  | "SUPERSEDED";
export type ReportStorageProvider = "LOCAL" | "S3";
export type PaymentProviderKind = "RAZORPAY" | "TEST";
export type PaymentStatus = "CREATED" | "PENDING" | "PAID" | "FAILED";
export type NotificationType =
  | "BOOKING_CREATED"
  | "PAYMENT_CONFIRMED"
  | "PICKUP_SCHEDULED"
  | "SHIPMENT_IN_TRANSIT"
  | "SAMPLE_RECEIVED"
  | "SAMPLE_ACCEPTED"
  | "SAMPLE_REJECTED"
  | "LAB_TESTING_STARTED"
  | "REPORT_PUBLISHED";
export type NotificationChannel = "IN_APP" | "PUSH";
export type NotificationDeliveryStatus = "PENDING" | "SENT" | "FAILED" | "SKIPPED";
export type DevicePlatform = "ANDROID" | "IOS";

// Typed record interfaces (with optional hydrated relation properties for strict TS inference)
export interface PermissionRecord {
  id: string;
  code: string;
  roles?: RolePermissionRecord[];
}
export interface RolePermissionRecord {
  roleId: string;
  permissionId: string;
  role: RoleRecord;
  permission: PermissionRecord;
}
export interface RoleRecord {
  id: string;
  code: string;
  name?: string | null;
  description?: string | null;
  isSystem: boolean;
  isCustom?: boolean;
  isActive: boolean;
  users: UserRoleRecord[];
  permissions: RolePermissionRecord[];
}
export interface UserRoleRecord {
  userId: string;
  roleId: string;
  user: UserRecord;
  role: RoleRecord;
}
export interface ZoneServiceAreaRecord {
  id: string;
  zoneId: string;
  postalCode: string;
  isActive: boolean;
  customerArrangedCourierAvailable: boolean;
  bostaurusPickupAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
  zone: ZoneRecord;
}
export interface ZoneRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  users: UserZoneRecord[];
  serviceAreas: ZoneServiceAreaRecord[];
  bookings: BookingRecord[];
}
export interface UserZoneRecord {
  userId: string;
  zoneId: string;
  isActive: boolean;
  createdAt: Date;
  user: UserRecord;
  zone: ZoneRecord;
}
export interface CustomerProfileRecord {
  userId: string;
  fullName: string;
  email: string | null;
  alternatePhone?: string | null;
  companyName?: string | null;
  customerType?: string | null;
  createdAt: Date;
  updatedAt: Date;
  user: UserRecord;
}
export interface AddressRecord {
  id: string;
  userId: string;
  label: string | null;
  addressType?: string | null;
  recipientName: string;
  phone: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  district?: string | null;
  state: string;
  postalCode: string;
  country: string;
  landmark: string | null;
  pickupInstructions?: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  user: UserRecord;
}
export interface CustomerOtpChallengeRecord {
  id: string;
  normalizedPhone: string;
  verifierHash: string;
  nonce: string;
  expiresAt: Date;
  consumedAt: Date | null;
  attemptCount: number;
  createdAt: Date;
}
export interface CustomerSessionRecord {
  id: string;
  userId: string;
  accessTokenHash: string;
  refreshTokenHash: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
  createdAt: Date;
  revokedAt: Date | null;
  rotatedAt: Date | null;
  user: UserRecord;
}
export interface CustomerAccountTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  purpose: CustomerAccountTokenPurpose;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
  user: UserRecord;
}
export interface AuthSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  user: UserRecord;
}
export interface AuditLogRecord {
  id: string;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  zoneId: string | null;
  requestId: string | null;
  metadata: any;
  createdAt: Date;
  actor: UserRecord | null;
}
export interface UserRecord {
  id: string;
  loginId: string | null;
  email: string | null;
  emailVerifiedAt: Date | null;
  phone: string | null;
  name: string;
  passwordHash: string | null;
  isStaff: boolean;
  accountType: AccountType;
  isActive: boolean;
  failedAttempts: number;
  lockedUntil: Date | null;
  customPermissions?: string[];
  createdAt: Date;
  updatedAt: Date;
  roles: UserRoleRecord[];
  zones: UserZoneRecord[];
  sessions: AuthSessionRecord[];
  audits: AuditLogRecord[];
  customerProfile: CustomerProfileRecord | null;
  addresses: AddressRecord[];
  customerSessions: CustomerSessionRecord[];
  accountTokens: CustomerAccountTokenRecord[];
  bookings: BookingRecord[];
  payments: PaymentRecord[];
  notifications: NotificationRecord[];
  deviceRegistrations: DeviceRegistrationRecord[];
  _count?: { bookings?: number };
}
export interface TestCategoryRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  tests: TestRecord[];
}
export interface SampleTypeRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  defaultUnit: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  testVersions: TestVersionRecord[];
}
export interface ParameterDefinitionRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  defaultUnit: string | null;
  resultType: ParameterResultType;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface TestParameterRecord {
  testVersionId: string;
  parameterDefinitionId: string;
  displayOrder: number;
  unit: string | null;
  isRequired: boolean;
  decimalPrecision: number | null;
  referenceMin: Decimal | null;
  referenceMax: Decimal | null;
  referenceText: string | null;
  testVersion: TestVersionRecord;
  parameterDefinition: ParameterDefinitionRecord;
}
export interface TestVersionRecord {
  id: string;
  testId: string;
  versionNumber: number;
  description: string | null;
  sampleTypeId: string;
  sampleQuantity: Decimal | null;
  sampleQuantityUnit: string | null;
  sampleInstructions: string | null;
  customerInstructions: string | null;
  turnaroundHours: number | null;
  methodReference: string | null;
  status: TestVersionStatus;
  createdAt: Date;
  publishedAt: Date | null;
  test: TestRecord;
  sampleType: SampleTypeRecord;
  parameters: TestParameterRecord[];
}
export interface TestPriceRecord {
  id: string;
  testId: string;
  amount: Decimal;
  currency: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  isActive: boolean;
  createdAt: Date;
  test: TestRecord;
}
export interface TestRecord {
  id: string;
  code: string;
  name: string;
  imageUrl: string | null;
  imagePublicId: string | null;
  categoryId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  category: TestCategoryRecord;
  versions: TestVersionRecord[];
  prices: TestPriceRecord[];
  packageItems: TestPackageItemRecord[];
}
export interface TestPackageItemRecord {
  packageId: string;
  testId: string;
  displayOrder: number;
  package: TestPackageRecord;
  test: TestRecord;
}
export interface TestPackagePriceRecord {
  id: string;
  packageId: string;
  amount: Decimal;
  currency: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  isActive: boolean;
  createdAt: Date;
  package: TestPackageRecord;
}
export interface TestPackageRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  items: TestPackageItemRecord[];
  prices: TestPackagePriceRecord[];
}
export interface BookingItemRecord {
  id: string;
  bookingId: string;
  testId: string;
  testVersionId: string;
  sourcePackageId: string | null;
  testCodeSnapshot: string;
  testNameSnapshot: string;
  sourcePackageCodeSnapshot: string | null;
  sourcePackageNameSnapshot: string | null;
  sourcePackagePriceSnapshot: Decimal | null;
  definitionSnapshot: any;
  unitPrice: Decimal;
  currency: string;
  displayOrder: number;
  createdAt: Date;
  booking: BookingRecord;
  test: TestRecord;
  testVersion: TestVersionRecord;
  sourcePackage: TestPackageRecord | null;
  sample: SampleRecord | null;
  labTests: LabTestRecord[];
}
export interface ShipmentEventRecord {
  id: string;
  shipmentId: string;
  actorUserId: string;
  eventType: string;
  fromStatus: ShipmentStatus | null;
  toStatus: ShipmentStatus;
  notes: string | null;
  createdAt: Date;
  shipment: ShipmentRecord;
  actor: UserRecord;
}
export interface ShipmentRecord {
  id: string;
  bookingId: string;
  flow: ShipmentFlow;
  status: ShipmentStatus;
  courierProvider: string | null;
  trackingNumber: string | null;
  pickupReference: string | null;
  scheduledPickupAt: Date | null;
  pickedUpAt: Date | null;
  dispatchedAt: Date | null;
  deliveredAt: Date | null;
  receivedAt: Date | null;
  remarks: string | null;
  createdAt: Date;
  updatedAt: Date;
  booking: BookingRecord;
  events: ShipmentEventRecord[];
}
export interface SampleEventRecord {
  id: string;
  sampleId: string;
  actorUserId: string;
  eventType: string;
  fromStatus: SampleStatus | null;
  toStatus: SampleStatus;
  notes: string | null;
  createdAt: Date;
  sample: SampleRecord;
  actor: UserRecord;
}
export interface SampleRecord {
  id: string;
  bookingId: string;
  bookingItemId: string;
  sampleIdentifier: string;
  sampleTypeCode: string;
  sampleTypeName: string;
  specimenContainer: string | null;
  requiredQuantity: Decimal | null;
  quantityUnit: string | null;
  collectionRequirements: string | null;
  collectedAt: Date | null;
  receivedAt: Date | null;
  receivedQuantity: Decimal | null;
  condition: SampleCondition | null;
  rejectionReason: string | null;
  accessionNumber: string | null;
  barcode: string | null;
  status: SampleStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  booking: BookingRecord;
  bookingItem: BookingItemRecord;
  events: SampleEventRecord[];
  labTests: LabTestRecord[];
  labTestContexts: LabTestSampleContextRecord[];
  report: ReportRecord | null;
}
export interface LabTestSampleContextRecord {
  id: string;
  labTestId: string;
  sampleId: string;
  metadataSchemaVersion: number;
  sampleIdentifier: string;
  accessionNumber: string;
  barcode: string;
  sampleTypeCode: string;
  sampleTypeName: string;
  specimenContainer: string | null;
  requiredQuantity: Decimal | null;
  quantityUnit: string | null;
  receivedQuantity: Decimal | null;
  condition: SampleCondition;
  collectionRequirements: string | null;
  collectedAt: Date | null;
  receivedAt: Date;
  acceptedAt: Date;
  metadata: any;
  createdAt: Date;
  labTest: LabTestRecord;
  sample: SampleRecord;
}
export interface LabTestParameterRecord {
  id: string;
  labTestId: string;
  parameterDefinitionId: string;
  codeSnapshot: string;
  nameSnapshot: string;
  resultTypeSnapshot: ParameterResultType;
  unitSnapshot: string | null;
  isRequiredSnapshot: boolean;
  decimalPrecision: number | null;
  referenceMin: Decimal | null;
  referenceMax: Decimal | null;
  referenceText: string | null;
  displayOrder: number;
  createdAt: Date;
  labTest: LabTestRecord;
  parameterDefinition: ParameterDefinitionRecord;
  resultParameters: LabResultParameterRecord[];
}
export interface LabResultParameterRecord {
  id: string;
  labResultId: string;
  labTestParameterId: string;
  numericValue: Decimal | null;
  numericQualifier: NumericQualifier | null;
  textValue: string | null;
  booleanValue: boolean | null;
  qualitativeValue: string | null;
  createdAt: Date;
  updatedAt: Date;
  labResult: LabResultRecord;
  labTestParameter: LabTestParameterRecord;
}
export interface LabResultRecord {
  id: string;
  labTestId: string;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
  submittedAt: Date | null;
  completedAt: Date | null;
  labTest: LabTestRecord;
  parameters: LabResultParameterRecord[];
}
export interface LabTestEventRecord {
  id: string;
  labTestId: string;
  actorUserId: string;
  eventType: string;
  fromStatus: LabTestStatus | null;
  toStatus: LabTestStatus;
  notes: string | null;
  createdAt: Date;
  labTest: LabTestRecord;
  actor: UserRecord;
}
export interface LabTestRecord {
  id: string;
  bookingItemId: string;
  sampleId: string;
  testId: string;
  testVersionId: string;
  status: LabTestStatus;
  createdAt: Date;
  updatedAt: Date;
  startedAt: Date | null;
  submittedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  bookingItem: BookingItemRecord;
  sample: SampleRecord;
  test: TestRecord;
  testVersion: TestVersionRecord;
  sampleContext: LabTestSampleContextRecord | null;
  parameters: LabTestParameterRecord[];
  result: LabResultRecord | null;
  events: LabTestEventRecord[];
}
export interface ReportEventRecord {
  id: string;
  reportId: string;
  reportVersionId: string;
  actorUserId: string;
  eventType: string;
  fromStatus: ReportVersionStatus | null;
  toStatus: ReportVersionStatus;
  notes: string | null;
  createdAt: Date;
  report: ReportRecord;
  reportVersion: ReportVersionRecord;
  actor: UserRecord;
}
export interface ReportVersionRecord {
  id: string;
  reportId: string;
  versionNumber: number;
  status: ReportVersionStatus;
  snapshotSchemaVersion: number;
  snapshot: any;
  storageProvider: ReportStorageProvider;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  checksumSha256: string;
  amendmentReason: string | null;
  createdByUserId: string;
  verifiedByUserId: string | null;
  publishedByUserId: string | null;
  generatedAt: Date;
  verifiedAt: Date | null;
  publishedAt: Date | null;
  createdAt: Date;
  report: ReportRecord;
  createdBy: UserRecord;
  verifiedBy: UserRecord | null;
  publishedBy: UserRecord | null;
  events: ReportEventRecord[];
}
export interface ReportRecord {
  id: string;
  reportNumber: string;
  bookingId: string;
  sampleId: string;
  status: ReportStatus;
  currentVersionId: string | null;
  currentPublishedVersionId: string | null;
  createdAt: Date;
  updatedAt: Date;
  booking: BookingRecord;
  sample: SampleRecord;
  versions: ReportVersionRecord[];
  currentVersion: ReportVersionRecord | null;
  currentPublishedVersion: ReportVersionRecord | null;
  events: ReportEventRecord[];
}
export interface PaymentEventRecord {
  id: string;
  provider: PaymentProviderKind;
  providerEventId: string;
  paymentId: string | null;
  eventType: string;
  outcome: string;
  createdAt: Date;
  payment: PaymentRecord | null;
}
export interface PaymentRecord {
  id: string;
  bookingId: string;
  customerUserId: string;
  provider: PaymentProviderKind;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  amount: Decimal;
  currency: string;
  status: PaymentStatus;
  idempotencyKey: string;
  failureCode: string | null;
  failureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  verifiedAt: Date | null;
  booking: BookingRecord;
  customer: UserRecord;
  events: PaymentEventRecord[];
}
export interface BookingRecord {
  id: string;
  bookingNumber: string;
  customerUserId: string;
  serviceZoneId: string;
  sourceAddressId: string;
  addressSnapshot: any;
  status: BookingStatus;
  subtotal: Decimal;
  discountAmount: Decimal;
  total: Decimal;
  currency: string;
  idempotencyKey: string;
  requestFingerprint: string;
  createdAt: Date;
  updatedAt: Date;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  customer: UserRecord;
  serviceZone: ZoneRecord;
  items: BookingItemRecord[];
  payments: PaymentRecord[];
  shipment: ShipmentRecord | null;
  samples: SampleRecord[];
  reports: ReportRecord[];
}
export interface NotificationDeliveryRecord {
  id: string;
  notificationId: string;
  deviceRegistrationId: string | null;
  channel: NotificationChannel;
  status: NotificationDeliveryStatus;
  providerMessageId: string | null;
  failureCode: string | null;
  attemptedAt: Date | null;
  deliveredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  notification: NotificationRecord;
  deviceRegistration: DeviceRegistrationRecord | null;
}
export interface NotificationRecord {
  id: string;
  recipientUserId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: any;
  dedupeKey: string;
  readAt: Date | null;
  createdAt: Date;
  recipient: UserRecord;
  deliveries: NotificationDeliveryRecord[];
}
export interface DeviceRegistrationRecord {
  id: string;
  userId: string;
  token: string;
  platform: DevicePlatform;
  isActive: boolean;
  lastSeenAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user: UserRecord;
}
export interface RateLimitBucketRecord {
  keyHash: string;
  namespace: string;
  windowStartedAt: Date;
  count: number;
  expiresAt: Date;
  updatedAt: Date;
}

// CMS Records
export interface CmsSiteSettingsRecord {
  id: string;
  brandName: string;
  brandTagline: string;
  footerTagline: string;
  logoUrl: string;
  phone: string;
  email: string;
  address: string;
  platformUrl: string;
  copyrightText: string;
  privacyPolicyTitle: string;
  privacyPolicyBody: string;
  termsTitle: string;
  termsBody: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroCtaLabel: string;
  heroCtaHref: string;
  aboutStoryTitle: string;
  aboutStoryBody: string;
  aboutStoryImageUrl: string;
  aboutMissionTitle: string;
  aboutMissionBody: string;
  aboutVisionTitle: string;
  aboutVisionBody: string;
  homeServicesTitle?: string;
  homeServicesSubtitle?: string;
  homeProcessTitle?: string;
  homeProcessSubtitle?: string;
  processImageUrl?: string;
  homeIndustriesTitle?: string;
  homeIndustriesSubtitle?: string;
  servicesBannerTitle?: string;
  servicesBannerSubtitle?: string;
  servicesBannerImageUrl?: string;
  customTestTitle?: string;
  customTestSubtitle?: string;
  sectorsBannerTitle?: string;
  sectorsBannerSubtitle?: string;
  sectorsBannerImageUrl?: string;
  certificationsBannerTitle?: string;
  certificationsBannerSubtitle?: string;
  certificationsBannerImageUrl?: string;
  blogBannerTitle?: string;
  blogBannerSubtitle?: string;
  blogBannerImageUrl?: string;
  newsBannerTitle?: string;
  newsBannerSubtitle?: string;
  newsBannerImageUrl?: string;
  resourcesBannerTitle?: string;
  resourcesBannerSubtitle?: string;
  resourcesBannerImageUrl?: string;
  contactBannerTitle?: string;
  contactBannerSubtitle?: string;
  contactBannerImageUrl?: string;
  contactIntroTitle?: string;
  contactIntroBody?: string;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsBannerRecord {
  id: string;
  title: string;
  subtitle: string;
  badge: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  targetSurface: "WEB" | "MOBILE" | "BOTH";
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsSectionRecord {
  id: string;
  kind: "BENEFIT" | "PROCESS_STEP" | "WHY_CHOOSE" | "STAT" | "SERVICE_HIGHLIGHT";
  title: string;
  subtitle: string | null;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsSectorRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  imageUrl: string | null;
  featuredOnHome: boolean;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsBlogPostRecord {
  id: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  content: string;
  coverImageUrl: string | null;
  authorName: string;
  publishedDate: string;
  readTime: string;
  featuredOnHome: boolean;
  isPublished: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsNewsArticleRecord {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  coverImageUrl: string | null;
  publishedDate: string;
  readTime: string;
  isPublished: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsResourceRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  fileType: string;
  fileSize: string;
  downloadUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsCertificationRecord {
  id: string;
  title: string;
  tabGroup: "PLANS" | "RESOURCES" | "DOWNLOADS";
  summary: string;
  details: string | null;
  badge: string | null;
  documentUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsFaqRecord {
  id: string;
  question: string;
  answer: string;
  category: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsEnquiryRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  source: "WEB_CONTACT" | "CUSTOM_TEST" | "RESOURCE_REQUEST" | "MOBILE";
  status: "NEW" | "IN_REVIEW" | "RESOLVED";
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsPageConfigRecord {
  pageKey: string;
  label: string;
  routePath: string;
  metaTitle: string;
  metaDescription: string;
  canonicalPath: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImageUrl: string | null;
  keywords: string | null;
  noIndex: boolean;
  updatedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}
export interface CmsPageSectionRecord {
  id: string;
  pageKey: string;
  sectionType:
    | "TITLE_IMAGE"
    | "TITLE_DESC_IMAGE"
    | "BANNER_CTA"
    | "IMAGE_GALLERY"
    | "SERVICE_CARDS"
    | "FEATURE_GRID"
    | "TEXT_IMAGE_SPLIT"
    | "CUSTOM_CONTENT";
  title: string;
  subtitle: string | null;
  description: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  layoutVariant: string | null;
  items: unknown;
  status: "DRAFT" | "PUBLISHED";
  isEnabled: boolean;
  displayOrder: number;
  publishedSnapshot: unknown;
  publishedAt: Date | null;
  updatedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// Compatibility namespace so existing service modules keep full type safety
export const Prisma = {
  Decimal,
  PrismaClientKnownRequestError: MongoClientKnownRequestError,
};

/* eslint-disable @typescript-eslint/no-namespace */
export namespace Prisma {
  export type Decimal = InstanceType<typeof DecimalBase>;
  export type InputJsonValue = unknown;
  export type JsonValue = unknown;
  export type DateTimeFilter = {
    equals?: Date;
    in?: Date[];
    notIn?: Date[];
    lt?: Date;
    lte?: Date;
    gt?: Date;
    gte?: Date;
    not?: Date | DateTimeFilter;
  };
  export type TransactionClient = DbClient;
  export type UserInclude = Record<string, unknown>;
  export type UserWhereInput = Record<string, unknown>;
  export type BookingInclude = Record<string, unknown>;
  export type BookingWhereInput = Record<string, unknown>;
  export type SampleInclude = Record<string, unknown>;
  export type SampleWhereInput = Record<string, unknown>;
  export type ShipmentInclude = Record<string, unknown>;
  export type ShipmentWhereInput = Record<string, unknown>;
  export type LabTestInclude = Record<string, unknown>;
  export type LabTestWhereInput = Record<string, unknown>;
  export type ReportInclude = Record<string, unknown>;
  export type ReportWhereInput = Record<string, unknown>;
  export type PaymentInclude = Record<string, unknown>;
  export type PaymentWhereInput = Record<string, unknown>;
  export type AuditLogWhereInput = Record<string, unknown>;
  export type NotificationWhereInput = Record<string, unknown>;
  export type BookingItemCreateManyBookingInput = Record<string, unknown>;
  export type UserGetPayload<T = unknown> = UserRecord & { _payloadBrand?: T };
  export type BookingGetPayload<T = unknown> = BookingRecord & { _payloadBrand?: T };
  export type TestVersionGetPayload<T = unknown> = TestVersionRecord & { _payloadBrand?: T };
  export type TestGetPayload<T = unknown> = TestRecord & { _payloadBrand?: T };
  export type TestPackageGetPayload<T = unknown> = TestPackageRecord & { _payloadBrand?: T };
  export type ShipmentGetPayload<T = unknown> = ShipmentRecord & { _payloadBrand?: T };
  export type SampleGetPayload<T = unknown> = SampleRecord & { _payloadBrand?: T };
  export type LabTestGetPayload<T = unknown> = LabTestRecord & { _payloadBrand?: T };
  export type PaymentGetPayload<T = unknown> = PaymentRecord & { _payloadBrand?: T };
  export type ReportGetPayload<T = unknown> = ReportRecord & { _payloadBrand?: T };
}

export interface ModelDelegate<T = Record<string, any>> {
  findUnique(args: Record<string, any>): Promise<T | null>;
  findUniqueOrThrow(args: Record<string, any>): Promise<T>;
  findFirst(args?: Record<string, any>): Promise<T | null>;
  findFirstOrThrow(args?: Record<string, any>): Promise<T>;
  findMany(args?: Record<string, any>): Promise<T[]>;
  count(args?: Record<string, any>): Promise<number>;
  aggregate(args: Record<string, any>): Promise<Record<string, any>>;
  groupBy(args: Record<string, any>): Promise<any[]>;
  create(args: Record<string, any>): Promise<T>;
  createMany(args: { data: Record<string, any>[]; skipDuplicates?: boolean }): Promise<{ count: number }>;
  update(args: Record<string, any>): Promise<T>;
  updateMany(args: Record<string, any>): Promise<{ count: number }>;
  upsert(args: Record<string, any>): Promise<T>;
  delete(args: Record<string, any>): Promise<T>;
  deleteMany(args?: Record<string, any>): Promise<{ count: number }>;
}

export interface DbClient {
  [model: string]: any;
  user: ModelDelegate<UserRecord>;
  role: ModelDelegate<RoleRecord>;
  permission: ModelDelegate<PermissionRecord>;
  rolePermission: ModelDelegate<RolePermissionRecord>;
  userRole: ModelDelegate<UserRoleRecord>;
  zone: ModelDelegate<ZoneRecord>;
  customerProfile: ModelDelegate<CustomerProfileRecord>;
  address: ModelDelegate<AddressRecord>;
  customerOtpChallenge: ModelDelegate<CustomerOtpChallengeRecord>;
  customerSession: ModelDelegate<CustomerSessionRecord>;
  customerAccountToken: ModelDelegate<CustomerAccountTokenRecord>;
  zoneServiceArea: ModelDelegate<ZoneServiceAreaRecord>;
  userZone: ModelDelegate<UserZoneRecord>;
  authSession: ModelDelegate<AuthSessionRecord>;
  auditLog: ModelDelegate<AuditLogRecord>;
  testCategory: ModelDelegate<TestCategoryRecord>;
  sampleType: ModelDelegate<SampleTypeRecord>;
  test: ModelDelegate<TestRecord>;
  testVersion: ModelDelegate<TestVersionRecord>;
  parameterDefinition: ModelDelegate<ParameterDefinitionRecord>;
  testParameter: ModelDelegate<TestParameterRecord>;
  testPrice: ModelDelegate<TestPriceRecord>;
  testPackage: ModelDelegate<TestPackageRecord>;
  testPackageItem: ModelDelegate<TestPackageItemRecord>;
  testPackagePrice: ModelDelegate<TestPackagePriceRecord>;
  booking: ModelDelegate<BookingRecord>;
  bookingItem: ModelDelegate<BookingItemRecord>;
  shipment: ModelDelegate<ShipmentRecord>;
  shipmentEvent: ModelDelegate<ShipmentEventRecord>;
  sample: ModelDelegate<SampleRecord>;
  sampleEvent: ModelDelegate<SampleEventRecord>;
  labTest: ModelDelegate<LabTestRecord>;
  labTestSampleContext: ModelDelegate<LabTestSampleContextRecord>;
  labTestParameter: ModelDelegate<LabTestParameterRecord>;
  labResult: ModelDelegate<LabResultRecord>;
  labResultParameter: ModelDelegate<LabResultParameterRecord>;
  labTestEvent: ModelDelegate<LabTestEventRecord>;
  report: ModelDelegate<ReportRecord>;
  reportVersion: ModelDelegate<ReportVersionRecord>;
  reportEvent: ModelDelegate<ReportEventRecord>;
  payment: ModelDelegate<PaymentRecord>;
  paymentEvent: ModelDelegate<PaymentEventRecord>;
  notification: ModelDelegate<NotificationRecord>;
  deviceRegistration: ModelDelegate<DeviceRegistrationRecord>;
  notificationDelivery: ModelDelegate<NotificationDeliveryRecord>;
  rateLimitBucket: ModelDelegate<RateLimitBucketRecord>;
  cmsSiteSettings: ModelDelegate<CmsSiteSettingsRecord>;
  cmsBanner: ModelDelegate<CmsBannerRecord>;
  cmsSection: ModelDelegate<CmsSectionRecord>;
  cmsSector: ModelDelegate<CmsSectorRecord>;
  cmsBlogPost: ModelDelegate<CmsBlogPostRecord>;
  cmsNewsArticle: ModelDelegate<CmsNewsArticleRecord>;
  cmsResource: ModelDelegate<CmsResourceRecord>;
  cmsCertification: ModelDelegate<CmsCertificationRecord>;
  cmsFaq: ModelDelegate<CmsFaqRecord>;
  cmsEnquiry: ModelDelegate<CmsEnquiryRecord>;
  cmsPageConfig: ModelDelegate<CmsPageConfigRecord>;
  cmsPageSection: ModelDelegate<CmsPageSectionRecord>;
  $transaction<T>(fn: (tx: DbClient) => Promise<T>, options?: Record<string, unknown>): Promise<T>;
  $transaction<T extends readonly Promise<unknown>[]>(
    queries: [...T],
  ): Promise<{ [K in keyof T]: Awaited<T[K]> }>;
  $lock(key: string): Promise<void>;
  $nextSequence(name: string): Promise<number>;
  $aggregateRaw<T extends Document = Document>(
    collection: string,
    pipeline: Record<string, unknown>[],
  ): Promise<T[]>;
  $ping(): Promise<void>;
  $disconnect(): Promise<void>;
}

export type PrismaClient = DbClient;
