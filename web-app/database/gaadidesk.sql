/*M!999999\- enable the sandbox mode */ 

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `api_keys`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `api_keys` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  `key_prefix` char(8) NOT NULL,
  `key_hash` char(64) NOT NULL,
  `source_id` int(10) unsigned DEFAULT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `last_used_at` datetime DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `key_hash` (`key_hash`),
  KEY `fk_ak_source` (`source_id`),
  CONSTRAINT `fk_ak_source` FOREIGN KEY (`source_id`) REFERENCES `lead_sources` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `api_keys` DISABLE KEYS */;
/*!40000 ALTER TABLE `api_keys` ENABLE KEYS */;
DROP TABLE IF EXISTS `assignment_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `assignment_rules` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  `rule_type` enum('round_robin','source','branch','area','employee') NOT NULL,
  `source_id` int(10) unsigned DEFAULT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `area_keyword` varchar(80) DEFAULT NULL,
  `user_ids` varchar(255) NOT NULL COMMENT 'Comma separated user ids in rotation',
  `rr_pointer` int(10) unsigned NOT NULL DEFAULT 0,
  `priority` int(11) NOT NULL DEFAULT 10,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `assignment_rules` DISABLE KEYS */;
/*!40000 ALTER TABLE `assignment_rules` ENABLE KEYS */;
DROP TABLE IF EXISTS `attachments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `attachments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `entity_type` varchar(30) NOT NULL COMMENT 'inspection, pickup, document, purchase_payment, sale_payment, expense, inventory, listing, sale',
  `entity_id` int(10) unsigned NOT NULL,
  `category` varchar(40) DEFAULT NULL COMMENT 'front, rear, left, right, interior, dashboard, odometer, engine, chassis, rc, damage, additional, video ...',
  `phase` enum('before','after') DEFAULT NULL,
  `file_path` varchar(255) NOT NULL,
  `original_name` varchar(200) DEFAULT NULL,
  `mime` varchar(80) NOT NULL,
  `size_bytes` int(10) unsigned NOT NULL DEFAULT 0,
  `remarks` varchar(255) DEFAULT NULL,
  `uploaded_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_att_entity` (`entity_type`,`entity_id`),
  KEY `fk_att_user` (`uploaded_by`),
  CONSTRAINT `fk_att_user` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `attachments` DISABLE KEYS */;
/*!40000 ALTER TABLE `attachments` ENABLE KEYS */;
DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned DEFAULT NULL,
  `action` varchar(60) NOT NULL,
  `entity_type` varchar(40) DEFAULT NULL,
  `entity_id` int(10) unsigned DEFAULT NULL,
  `old_values` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`old_values`)),
  `new_values` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`new_values`)),
  `ip` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_audit_entity` (`entity_type`,`entity_id`),
  KEY `idx_audit_user` (`user_id`,`created_at`),
  KEY `idx_audit_time` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `booking_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `booking_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `booking_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `from_status` varchar(30) DEFAULT NULL,
  `to_status` varchar(30) DEFAULT NULL,
  `old_slot` varchar(40) DEFAULT NULL,
  `new_slot` varchar(40) DEFAULT NULL,
  `note` varchar(500) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_bh_booking` (`booking_id`),
  CONSTRAINT `fk_bh_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `booking_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `booking_history` ENABLE KEYS */;
DROP TABLE IF EXISTS `bookings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `bookings` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `booking_code` varchar(20) NOT NULL,
  `lead_id` int(10) unsigned NOT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `inspection_date` date NOT NULL,
  `inspection_time` time NOT NULL,
  `duration_min` smallint(5) unsigned NOT NULL DEFAULT 60,
  `address` varchar(255) NOT NULL,
  `map_url` varchar(500) DEFAULT NULL,
  `lat` decimal(10,7) DEFAULT NULL,
  `lng` decimal(10,7) DEFAULT NULL,
  `inspector_id` int(10) unsigned DEFAULT NULL,
  `team` varchar(80) DEFAULT NULL,
  `status` enum('requested','confirmed','inspector_assigned','on_the_way','reached','started','completed','rescheduled','cancelled','no_show') NOT NULL DEFAULT 'requested',
  `customer_availability` varchar(120) DEFAULT NULL,
  `instructions` varchar(500) DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `booking_code` (`booking_code`),
  KEY `idx_bk_date` (`inspection_date`,`inspection_time`),
  KEY `idx_bk_inspector` (`inspector_id`,`inspection_date`),
  KEY `idx_bk_status` (`status`),
  KEY `fk_bk_lead` (`lead_id`),
  KEY `fk_bk_branch` (`branch_id`),
  CONSTRAINT `fk_bk_branch` FOREIGN KEY (`branch_id`) REFERENCES `branches` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_bk_inspector` FOREIGN KEY (`inspector_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_bk_lead` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `bookings` DISABLE KEYS */;
/*!40000 ALTER TABLE `bookings` ENABLE KEYS */;
DROP TABLE IF EXISTS `branches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `branches` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) NOT NULL,
  `name` varchar(120) NOT NULL,
  `type` enum('branch','yard','both') NOT NULL DEFAULT 'branch',
  `city` varchar(80) DEFAULT NULL,
  `state` varchar(80) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `manager_id` int(10) unsigned DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `fk_branch_manager` (`manager_id`),
  CONSTRAINT `fk_branch_manager` FOREIGN KEY (`manager_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `branches` DISABLE KEYS */;
INSERT INTO `branches` VALUES
(1,'HO','Head Office','both','Delhi',NULL,NULL,NULL,1,1,'2026-11-21 18:31:20','2026-11-21 18:31:20');
/*!40000 ALTER TABLE `branches` ENABLE KEYS */;
DROP TABLE IF EXISTS `buyers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `buyers` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `mobile` varchar(15) NOT NULL,
  `email` varchar(160) DEFAULT NULL,
  `buyer_type` enum('individual','dealer','scrap_dealer','corporate','other') NOT NULL DEFAULT 'individual',
  `address` varchar(255) DEFAULT NULL,
  `city` varchar(80) DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_buyer_mobile` (`mobile`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `buyers` DISABLE KEYS */;
/*!40000 ALTER TABLE `buyers` ENABLE KEYS */;
DROP TABLE IF EXISTS `calls`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `calls` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `lead_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `direction` enum('outgoing','incoming') NOT NULL DEFAULT 'outgoing',
  `outcome` enum('connected','not_answered','busy','switched_off','wrong_number','call_back') NOT NULL,
  `duration_sec` int(10) unsigned DEFAULT NULL,
  `notes` varchar(500) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_calls_lead` (`lead_id`),
  KEY `idx_calls_user_time` (`user_id`,`created_at`),
  CONSTRAINT `fk_calls_lead` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_calls_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `calls` DISABLE KEYS */;
/*!40000 ALTER TABLE `calls` ENABLE KEYS */;
DROP TABLE IF EXISTS `car_brands`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `car_brands` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(60) NOT NULL,
  `origin` varchar(40) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=40 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `car_brands` DISABLE KEYS */;
INSERT INTO `car_brands` VALUES
(1,'Maruti Suzuki','India',1),
(2,'Hyundai','South Korea',1),
(3,'Tata','India',1),
(4,'Mahindra','India',1),
(5,'Toyota','Japan',1),
(6,'Honda','Japan',1),
(7,'Renault','France',1),
(8,'Nissan','Japan',1),
(9,'Kia','South Korea',1),
(10,'Volkswagen','Germany',1),
(11,'Skoda','Czech Republic',1),
(12,'MG','UK / China',1),
(13,'Ford','USA',1),
(14,'Chevrolet','USA',1),
(15,'Fiat','Italy',1),
(16,'Jeep','USA',1),
(17,'Datsun','Japan',1),
(18,'Mitsubishi','Japan',1),
(19,'Isuzu','Japan',1),
(20,'Citroen','France',1),
(21,'BYD','China',1),
(22,'BMW','Germany',1),
(23,'Mercedes-Benz','Germany',1),
(24,'Audi','Germany',1),
(25,'Volvo','Sweden',1),
(26,'Jaguar','UK',1),
(27,'Land Rover','UK',1),
(28,'Lexus','Japan',1),
(29,'Porsche','Germany',1),
(30,'MINI','UK',1),
(31,'Tesla','USA',1),
(32,'Hindustan Motors','India',1),
(33,'Premier','India',1),
(34,'Force Motors','India',1),
(35,'Opel','Germany',1),
(36,'Daewoo','South Korea',1),
(37,'San Motors','India',1),
(38,'Reva','India',1),
(39,'VinFast','Vietnam',1);
/*!40000 ALTER TABLE `car_brands` ENABLE KEYS */;
DROP TABLE IF EXISTS `car_models`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `car_models` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `brand_id` int(10) unsigned NOT NULL,
  `name` varchar(80) NOT NULL,
  `category_id` int(10) unsigned DEFAULT NULL,
  `is_discontinued` tinyint(1) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_model` (`brand_id`,`name`),
  KEY `fk_model_cat` (`category_id`),
  CONSTRAINT `fk_model_brand` FOREIGN KEY (`brand_id`) REFERENCES `car_brands` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_model_cat` FOREIGN KEY (`category_id`) REFERENCES `vehicle_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=337 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `car_models` DISABLE KEYS */;
INSERT INTO `car_models` VALUES
(1,1,'Alto',1,0,1),
(2,1,'Alto 800',1,1,1),
(3,1,'Alto K10',1,0,1),
(4,1,'Swift',1,0,1),
(5,1,'Dzire',2,0,1),
(6,1,'Swift Dzire',2,1,1),
(7,1,'Baleno',1,0,1),
(8,1,'Wagon R',1,0,1),
(9,1,'Brezza',3,0,1),
(10,1,'Vitara Brezza',3,1,1),
(11,1,'Ertiga',5,0,1),
(12,1,'Celerio',1,0,1),
(13,1,'Eeco',6,0,1),
(14,1,'Grand Vitara',4,0,1),
(15,1,'Fronx',3,0,1),
(16,1,'XL6',5,0,1),
(17,1,'Ignis',1,0,1),
(18,1,'S-Presso',1,0,1),
(19,1,'Ciaz',2,0,1),
(20,1,'Jimny',4,0,1),
(21,1,'Invicto',5,0,1),
(22,1,'Omni',6,1,1),
(23,1,'Maruti 800',1,1,1),
(24,1,'Zen',1,1,1),
(25,1,'Zen Estilo',1,1,1),
(26,1,'Esteem',2,1,1),
(27,1,'Gypsy',4,1,1),
(28,1,'A-Star',1,1,1),
(29,1,'Ritz',1,1,1),
(30,1,'SX4',2,1,1),
(31,1,'Kizashi',2,1,1),
(32,1,'Versa',6,1,1),
(33,1,'S-Cross',3,1,1),
(34,1,'Baleno RS',1,1,1),
(35,1,'Dzire Tour',2,0,1),
(36,1,'Victoris',3,0,1),
(37,1,'e Vitara',4,0,1),
(38,2,'Santro',1,1,1),
(39,2,'Santro Xing',1,1,1),
(40,2,'i10',1,1,1),
(41,2,'Grand i10',1,1,1),
(42,2,'Grand i10 Nios',1,0,1),
(43,2,'i20',1,0,1),
(44,2,'Elite i20',1,1,1),
(45,2,'i20 Active',1,1,1),
(46,2,'Aura',2,0,1),
(47,2,'Xcent',2,1,1),
(48,2,'Verna',2,0,1),
(49,2,'Fluidic Verna',2,1,1),
(50,2,'Creta',4,0,1),
(51,2,'Venue',3,0,1),
(52,2,'Alcazar',4,0,1),
(53,2,'Tucson',4,0,1),
(54,2,'Exter',3,0,1),
(55,2,'Eon',1,1,1),
(56,2,'Accent',2,1,1),
(57,2,'Getz',1,1,1),
(58,2,'Elantra',2,1,1),
(59,2,'Sonata',2,1,1),
(60,2,'Santa Fe',4,1,1),
(61,2,'Ioniq 5',4,0,1),
(62,2,'Kona Electric',3,1,1),
(63,2,'Creta Electric',4,0,1),
(64,3,'Nexon',3,0,1),
(65,3,'Nexon EV',3,0,1),
(66,3,'Punch',3,0,1),
(67,3,'Punch EV',3,0,1),
(68,3,'Tiago',1,0,1),
(69,3,'Tiago EV',1,0,1),
(70,3,'Tigor',2,0,1),
(71,3,'Tigor EV',2,0,1),
(72,3,'Altroz',1,0,1),
(73,3,'Harrier',4,0,1),
(74,3,'Safari',4,0,1),
(75,3,'Curvv',3,0,1),
(76,3,'Indica',1,1,1),
(77,3,'Indica Vista',1,1,1),
(78,3,'Indigo',2,1,1),
(79,3,'Indigo CS',2,1,1),
(80,3,'Indigo Manza',2,1,1),
(81,3,'Sumo',5,1,1),
(82,3,'Sumo Gold',5,1,1),
(83,3,'Sumo Grande',5,1,1),
(84,3,'Safari Storme',4,1,1),
(85,3,'Zest',2,1,1),
(86,3,'Bolt',1,1,1),
(87,3,'Nano',1,1,1),
(88,3,'Hexa',4,1,1),
(89,3,'Aria',5,1,1),
(90,3,'Xenon',7,1,1),
(91,3,'Sierra',4,0,1),
(92,4,'Scorpio',4,0,1),
(93,4,'Scorpio N',4,0,1),
(94,4,'Scorpio Classic',4,0,1),
(95,4,'Bolero',4,0,1),
(96,4,'Bolero Neo',4,0,1),
(97,4,'Bolero Pik-Up',7,0,1),
(98,4,'Thar',4,0,1),
(99,4,'Thar Roxx',4,0,1),
(100,4,'XUV300',3,1,1),
(101,4,'XUV 3XO',3,0,1),
(102,4,'XUV400',3,0,1),
(103,4,'XUV500',4,1,1),
(104,4,'XUV700',4,0,1),
(105,4,'KUV100',1,1,1),
(106,4,'Marazzo',5,0,1),
(107,4,'TUV300',3,1,1),
(108,4,'Xylo',5,1,1),
(109,4,'Quanto',3,1,1),
(110,4,'Verito',2,1,1),
(111,4,'Logan',2,1,1),
(112,4,'e2o',1,1,1),
(113,4,'Alturas G4',4,1,1),
(114,4,'Armada',4,1,1),
(115,4,'Commander',4,1,1),
(116,4,'BE 6',4,0,1),
(117,4,'XEV 9e',4,0,1),
(118,5,'Innova',5,1,1),
(119,5,'Innova Crysta',5,0,1),
(120,5,'Innova Hycross',5,0,1),
(121,5,'Fortuner',4,0,1),
(122,5,'Legender',4,0,1),
(123,5,'Etios',2,1,1),
(124,5,'Etios Liva',1,1,1),
(125,5,'Etios Cross',1,1,1),
(126,5,'Glanza',1,0,1),
(127,5,'Urban Cruiser',3,1,1),
(128,5,'Urban Cruiser Hyryder',4,0,1),
(129,5,'Urban Cruiser Taisor',3,0,1),
(130,5,'Corolla',2,1,1),
(131,5,'Corolla Altis',2,1,1),
(132,5,'Camry',2,0,1),
(133,5,'Qualis',5,1,1),
(134,5,'Yaris',2,1,1),
(135,5,'Rumion',5,0,1),
(136,5,'Hilux',7,0,1),
(137,5,'Land Cruiser',8,0,1),
(138,5,'Vellfire',8,0,1),
(139,6,'City',2,0,1),
(140,6,'City Hybrid',2,0,1),
(141,6,'Amaze',2,0,1),
(142,6,'Jazz',1,1,1),
(143,6,'Brio',1,1,1),
(144,6,'Civic',2,1,1),
(145,6,'Accord',2,1,1),
(146,6,'WR-V',3,1,1),
(147,6,'Mobilio',5,1,1),
(148,6,'BR-V',4,1,1),
(149,6,'CR-V',4,1,1),
(150,6,'Elevate',4,0,1),
(151,7,'Kwid',1,0,1),
(152,7,'Triber',5,0,1),
(153,7,'Kiger',3,0,1),
(154,7,'Duster',4,1,1),
(155,7,'Lodgy',5,1,1),
(156,7,'Pulse',1,1,1),
(157,7,'Scala',2,1,1),
(158,7,'Captur',4,1,1),
(159,7,'Fluence',2,1,1),
(160,7,'Koleos',4,1,1),
(161,8,'Micra',1,1,1),
(162,8,'Micra Active',1,1,1),
(163,8,'Sunny',2,1,1),
(164,8,'Magnite',3,0,1),
(165,8,'Terrano',4,1,1),
(166,8,'Kicks',4,1,1),
(167,8,'X-Trail',4,0,1),
(168,8,'Teana',2,1,1),
(169,8,'Evalia',5,1,1),
(170,9,'Seltos',4,0,1),
(171,9,'Sonet',3,0,1),
(172,9,'Carens',5,0,1),
(173,9,'Carnival',8,0,1),
(174,9,'EV6',8,0,1),
(175,9,'EV9',8,0,1),
(176,9,'Syros',3,0,1),
(177,9,'Carens Clavis',5,0,1),
(178,10,'Polo',1,1,1),
(179,10,'Vento',2,1,1),
(180,10,'Virtus',2,0,1),
(181,10,'Taigun',4,0,1),
(182,10,'Tiguan',4,0,1),
(183,10,'Jetta',2,1,1),
(184,10,'Ameo',2,1,1),
(185,10,'Passat',2,1,1),
(186,10,'T-Roc',4,1,1),
(187,11,'Rapid',2,1,1),
(188,11,'Slavia',2,0,1),
(189,11,'Kushaq',4,0,1),
(190,11,'Kylaq',3,0,1),
(191,11,'Superb',2,0,1),
(192,11,'Octavia',2,1,1),
(193,11,'Kodiaq',4,0,1),
(194,11,'Fabia',1,1,1),
(195,11,'Laura',2,1,1),
(196,11,'Yeti',4,1,1),
(197,12,'Hector',4,0,1),
(198,12,'Hector Plus',4,0,1),
(199,12,'Astor',4,0,1),
(200,12,'Gloster',4,0,1),
(201,12,'Comet EV',1,0,1),
(202,12,'ZS EV',4,0,1),
(203,12,'Windsor EV',3,0,1),
(204,13,'EcoSport',3,1,1),
(205,13,'Figo',1,1,1),
(206,13,'Figo Aspire',2,1,1),
(207,13,'Freestyle',1,1,1),
(208,13,'Endeavour',4,1,1),
(209,13,'Fiesta',2,1,1),
(210,13,'Fiesta Classic',2,1,1),
(211,13,'Ikon',2,1,1),
(212,13,'Fusion',1,1,1),
(213,13,'Mustang',8,1,1),
(214,14,'Beat',1,1,1),
(215,14,'Spark',1,1,1),
(216,14,'Cruze',2,1,1),
(217,14,'Sail',2,1,1),
(218,14,'Sail U-VA',1,1,1),
(219,14,'Enjoy',5,1,1),
(220,14,'Tavera',5,1,1),
(221,14,'Optra',2,1,1),
(222,14,'Aveo',2,1,1),
(223,14,'Aveo U-VA',1,1,1),
(224,14,'Captiva',4,1,1),
(225,14,'Trailblazer',4,1,1),
(226,15,'Punto',1,1,1),
(227,15,'Grande Punto',1,1,1),
(228,15,'Linea',2,1,1),
(229,15,'Palio',1,1,1),
(230,15,'Avventura',1,1,1),
(231,15,'Uno',1,1,1),
(232,15,'Siena',2,1,1),
(233,16,'Compass',4,0,1),
(234,16,'Meridian',4,0,1),
(235,16,'Wrangler',4,0,1),
(236,16,'Grand Cherokee',8,0,1),
(237,17,'redi-GO',1,1,1),
(238,17,'GO',1,1,1),
(239,17,'GO+',5,1,1),
(240,18,'Pajero',4,1,1),
(241,18,'Pajero Sport',4,1,1),
(242,18,'Outlander',4,1,1),
(243,18,'Lancer',2,1,1),
(244,18,'Cedia',2,1,1),
(245,19,'D-Max V-Cross',7,0,1),
(246,19,'MU-X',4,0,1),
(247,19,'D-Max',7,0,1),
(248,20,'C3',1,0,1),
(249,20,'C3 Aircross',3,0,1),
(250,20,'Basalt',3,0,1),
(251,20,'eC3',1,0,1),
(252,20,'C5 Aircross',4,0,1),
(253,21,'Atto 3',4,0,1),
(254,21,'Seal',8,0,1),
(255,21,'eMax 7',5,0,1),
(256,21,'Sealion 7',8,0,1),
(257,21,'e6',5,1,1),
(258,22,'3 Series',8,0,1),
(259,22,'5 Series',8,0,1),
(260,22,'7 Series',8,0,1),
(261,22,'X1',8,0,1),
(262,22,'X3',8,0,1),
(263,22,'X5',8,0,1),
(264,22,'X7',8,0,1),
(265,22,'2 Series Gran Coupe',8,0,1),
(266,22,'iX',8,0,1),
(267,22,'i4',8,0,1),
(268,23,'A-Class',8,0,1),
(269,23,'C-Class',8,0,1),
(270,23,'E-Class',8,0,1),
(271,23,'S-Class',8,0,1),
(272,23,'GLA',8,0,1),
(273,23,'GLC',8,0,1),
(274,23,'GLE',8,0,1),
(275,23,'GLS',8,0,1),
(276,23,'EQS',8,0,1),
(277,24,'A3',8,1,1),
(278,24,'A4',8,0,1),
(279,24,'A6',8,0,1),
(280,24,'A8',8,0,1),
(281,24,'Q3',8,0,1),
(282,24,'Q5',8,0,1),
(283,24,'Q7',8,0,1),
(284,24,'Q8',8,0,1),
(285,24,'e-tron',8,0,1),
(286,25,'XC40',8,0,1),
(287,25,'XC60',8,0,1),
(288,25,'XC90',8,0,1),
(289,25,'S60',8,0,1),
(290,25,'S90',8,0,1),
(291,25,'C40 Recharge',8,0,1),
(292,25,'EX40',8,0,1),
(293,26,'XE',8,1,1),
(294,26,'XF',8,1,1),
(295,26,'XJ',8,1,1),
(296,26,'F-Pace',8,0,1),
(297,26,'I-Pace',8,0,1),
(298,27,'Defender',8,0,1),
(299,27,'Discovery',8,0,1),
(300,27,'Discovery Sport',8,0,1),
(301,27,'Range Rover',8,0,1),
(302,27,'Range Rover Sport',8,0,1),
(303,27,'Range Rover Evoque',8,0,1),
(304,27,'Range Rover Velar',8,0,1),
(305,27,'Freelander 2',8,1,1),
(306,28,'ES',8,0,1),
(307,28,'NX',8,0,1),
(308,28,'RX',8,0,1),
(309,28,'LX',8,0,1),
(310,28,'LM',8,0,1),
(311,29,'Macan',8,0,1),
(312,29,'Cayenne',8,0,1),
(313,29,'911',8,0,1),
(314,29,'Panamera',8,0,1),
(315,29,'Taycan',8,0,1),
(316,30,'Cooper',8,0,1),
(317,30,'Countryman',8,0,1),
(318,30,'Cooper SE',8,0,1),
(319,31,'Model Y',8,0,1),
(320,31,'Model 3',8,0,1),
(321,32,'Ambassador',2,1,1),
(322,32,'Contessa',2,1,1),
(323,33,'Padmini',2,1,1),
(324,33,'Rio',3,1,1),
(325,34,'Gurkha',4,0,1),
(326,34,'Trax',6,0,1),
(327,34,'Traveller',6,0,1),
(328,34,'Urbania',6,0,1),
(329,35,'Astra',2,1,1),
(330,35,'Corsa',2,1,1),
(331,36,'Matiz',1,1,1),
(332,36,'Cielo',2,1,1),
(333,37,'Storm',1,1,1),
(334,38,'Reva i',1,1,1),
(335,39,'VF 6',4,0,1),
(336,39,'VF 7',4,0,1);
/*!40000 ALTER TABLE `car_models` ENABLE KEYS */;
DROP TABLE IF EXISTS `car_variants`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `car_variants` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `model_id` int(10) unsigned NOT NULL,
  `name` varchar(80) NOT NULL,
  `fuel_type_id` int(10) unsigned DEFAULT NULL,
  `transmission_id` int(10) unsigned DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_variant` (`model_id`,`name`),
  KEY `fk_variant_fuel` (`fuel_type_id`),
  KEY `fk_variant_trans` (`transmission_id`),
  CONSTRAINT `fk_variant_fuel` FOREIGN KEY (`fuel_type_id`) REFERENCES `fuel_types` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_variant_model` FOREIGN KEY (`model_id`) REFERENCES `car_models` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_variant_trans` FOREIGN KEY (`transmission_id`) REFERENCES `transmissions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=65 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `car_variants` DISABLE KEYS */;
INSERT INTO `car_variants` VALUES
(1,4,'LXi',NULL,NULL,1),
(2,4,'VXi',NULL,NULL,1),
(3,4,'ZXi',NULL,NULL,1),
(4,4,'ZXi+',NULL,NULL,1),
(5,4,'LDi',NULL,NULL,1),
(6,4,'VDi',NULL,NULL,1),
(7,4,'ZDi',NULL,NULL,1),
(8,1,'STD',NULL,NULL,1),
(9,1,'LX',NULL,NULL,1),
(10,1,'LXi',NULL,NULL,1),
(11,1,'VXi',NULL,NULL,1),
(12,8,'LXi',NULL,NULL,1),
(13,8,'VXi',NULL,NULL,1),
(14,8,'ZXi',NULL,NULL,1),
(15,8,'LXi CNG',NULL,NULL,1),
(16,5,'LXi',NULL,NULL,1),
(17,5,'VXi',NULL,NULL,1),
(18,5,'ZXi',NULL,NULL,1),
(19,5,'ZXi+',NULL,NULL,1),
(20,5,'VDi',NULL,NULL,1),
(21,5,'ZDi',NULL,NULL,1),
(22,40,'D-Lite',NULL,NULL,1),
(23,40,'Era',NULL,NULL,1),
(24,40,'Magna',NULL,NULL,1),
(25,40,'Sportz',NULL,NULL,1),
(26,40,'Asta',NULL,NULL,1),
(27,50,'E',NULL,NULL,1),
(28,50,'EX',NULL,NULL,1),
(29,50,'S',NULL,NULL,1),
(30,50,'S(O)',NULL,NULL,1),
(31,50,'SX',NULL,NULL,1),
(32,50,'SX(O)',NULL,NULL,1),
(33,38,'Era',NULL,NULL,1),
(34,38,'Magna',NULL,NULL,1),
(35,38,'Sportz',NULL,NULL,1),
(36,38,'Asta',NULL,NULL,1),
(37,64,'Smart',NULL,NULL,1),
(38,64,'Pure',NULL,NULL,1),
(39,64,'Creative',NULL,NULL,1),
(40,64,'Fearless',NULL,NULL,1),
(41,76,'DLS',NULL,NULL,1),
(42,76,'DLE',NULL,NULL,1),
(43,76,'DLX',NULL,NULL,1),
(44,76,'GLS',NULL,NULL,1),
(45,92,'S3',NULL,NULL,1),
(46,92,'S5',NULL,NULL,1),
(47,92,'S7',NULL,NULL,1),
(48,92,'S9',NULL,NULL,1),
(49,92,'S11',NULL,NULL,1),
(50,95,'B4',NULL,NULL,1),
(51,95,'B6',NULL,NULL,1),
(52,95,'B6(O)',NULL,NULL,1),
(53,95,'SLE',NULL,NULL,1),
(54,95,'ZLX',NULL,NULL,1),
(55,118,'E',NULL,NULL,1),
(56,118,'G',NULL,NULL,1),
(57,118,'GX',NULL,NULL,1),
(58,118,'V',NULL,NULL,1),
(59,118,'VX',NULL,NULL,1),
(60,139,'E',NULL,NULL,1),
(61,139,'S',NULL,NULL,1),
(62,139,'V',NULL,NULL,1),
(63,139,'VX',NULL,NULL,1),
(64,139,'ZX',NULL,NULL,1);
/*!40000 ALTER TABLE `car_variants` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_rules` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `rule_type` enum('per_purchase','per_sale','profit_percent','target_bonus') NOT NULL,
  `role_id` int(10) unsigned DEFAULT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `amount` decimal(12,2) DEFAULT NULL,
  `percent` decimal(5,2) DEFAULT NULL,
  `target_count` int(11) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_cr_role` (`role_id`),
  KEY `fk_cr_user` (`user_id`),
  CONSTRAINT `fk_cr_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cr_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_rules` DISABLE KEYS */;
/*!40000 ALTER TABLE `commission_rules` ENABLE KEYS */;
DROP TABLE IF EXISTS `commissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commissions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `rule_id` int(10) unsigned DEFAULT NULL,
  `source_type` enum('purchase','sale','target','manual') NOT NULL,
  `source_id` int(10) unsigned DEFAULT NULL,
  `period` char(7) NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `status` enum('pending','approved','paid','cancelled') NOT NULL DEFAULT 'pending',
  `notes` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_comm` (`user_id`,`rule_id`,`source_type`,`source_id`),
  KEY `idx_comm_period` (`period`),
  KEY `fk_comm_rule` (`rule_id`),
  CONSTRAINT `fk_comm_rule` FOREIGN KEY (`rule_id`) REFERENCES `commission_rules` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_comm_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `commissions` ENABLE KEYS */;
DROP TABLE IF EXISTS `company_expenses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `company_expenses` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `expense_code` varchar(20) NOT NULL,
  `category_id` int(10) unsigned NOT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `inventory_id` int(10) unsigned DEFAULT NULL,
  `amount` decimal(12,2) NOT NULL,
  `expense_date` date NOT NULL,
  `method` varchar(40) DEFAULT NULL,
  `paid_by` varchar(80) DEFAULT NULL,
  `description` varchar(500) DEFAULT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `approved_by` int(10) unsigned DEFAULT NULL,
  `approved_at` datetime DEFAULT NULL,
  `reject_reason` varchar(255) DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `expense_code` (`expense_code`),
  KEY `idx_ce_date` (`expense_date`),
  KEY `idx_ce_status` (`status`),
  KEY `fk_ce_cat` (`category_id`),
  KEY `fk_ce_branch` (`branch_id`),
  KEY `fk_ce_inv` (`inventory_id`),
  CONSTRAINT `fk_ce_branch` FOREIGN KEY (`branch_id`) REFERENCES `branches` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ce_cat` FOREIGN KEY (`category_id`) REFERENCES `expense_categories` (`id`),
  CONSTRAINT `fk_ce_inv` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `company_expenses` DISABLE KEYS */;
/*!40000 ALTER TABLE `company_expenses` ENABLE KEYS */;
DROP TABLE IF EXISTS `custom_fields`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `custom_fields` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `module` varchar(40) NOT NULL DEFAULT 'leads',
  `field_key` varchar(40) NOT NULL,
  `label` varchar(80) NOT NULL,
  `field_type` enum('text','number','date','select') NOT NULL DEFAULT 'text',
  `options` varchar(500) DEFAULT NULL COMMENT 'Comma separated for select',
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cf` (`module`,`field_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `custom_fields` DISABLE KEYS */;
/*!40000 ALTER TABLE `custom_fields` ENABLE KEYS */;
DROP TABLE IF EXISTS `customers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `customers` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `mobile` varchar(15) NOT NULL,
  `alt_mobile` varchar(15) DEFAULT NULL,
  `whatsapp` varchar(15) DEFAULT NULL,
  `email` varchar(160) DEFAULT NULL,
  `customer_type` enum('individual','dealer','corporate','fleet','other') NOT NULL DEFAULT 'individual',
  `preferred_time` varchar(40) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `city` varchar(80) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_cust_mobile` (`mobile`),
  KEY `idx_cust_alt` (`alt_mobile`),
  KEY `idx_cust_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `customers` DISABLE KEYS */;
/*!40000 ALTER TABLE `customers` ENABLE KEYS */;
DROP TABLE IF EXISTS `document_types`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `document_types` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  `is_required` tinyint(1) NOT NULL DEFAULT 0,
  `has_expiry` tinyint(1) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `document_types` DISABLE KEYS */;
INSERT INTO `document_types` VALUES
(1,'RC Copy',1,0,1),
(2,'Seller ID Proof (Aadhaar / PAN / other permitted)',1,0,1),
(3,'Seller Ownership Details',1,0,1),
(4,'Purchase Agreement',1,0,1),
(5,'Delivery Receipt',1,0,1),
(6,'Payment Proof',1,0,1),
(7,'NOC',0,0,1),
(8,'Loan Clearance / Form 35',0,0,1),
(9,'RTO Documents (Form 28/29/30)',0,0,1),
(10,'Insurance Copy',0,1,1),
(11,'PUC Certificate',0,1,1),
(12,'Certificate of Deposit (CD)',0,0,1),
(13,'Certificate of Vehicle Scrapping (CVS)',0,0,1),
(14,'Other Document',0,0,1);
/*!40000 ALTER TABLE `document_types` ENABLE KEYS */;
DROP TABLE IF EXISTS `employee_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `employee_profiles` (
  `user_id` int(10) unsigned NOT NULL,
  `designation` varchar(80) DEFAULT NULL,
  `department` varchar(80) DEFAULT NULL,
  `joining_date` date DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `emergency_contact` varchar(60) DEFAULT NULL,
  `photo_path` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_ep_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `employee_profiles` DISABLE KEYS */;
/*!40000 ALTER TABLE `employee_profiles` ENABLE KEYS */;
DROP TABLE IF EXISTS `expense_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `expense_categories` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  `vehicle_cost_type` enum('repair','transport','documentation','fuel','pickup','commission','dealer_commission','other') DEFAULT NULL COMMENT 'When set and an expense is linked to a stock vehicle, it is allocated to that vehicle',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `expense_categories` DISABLE KEYS */;
INSERT INTO `expense_categories` VALUES
(1,'Vehicle Pickup','pickup',1),
(2,'Fuel','fuel',1),
(3,'Repairs','repair',1),
(4,'Staff Salary',NULL,1),
(5,'Office Rent',NULL,1),
(6,'Marketing',NULL,1),
(7,'Advertising',NULL,1),
(8,'Documentation','documentation',1),
(9,'Yard Expenses',NULL,1),
(10,'Transportation','transport',1),
(11,'Commission','commission',1),
(12,'Dealer Commission','dealer_commission',1),
(13,'Miscellaneous','other',1);
/*!40000 ALTER TABLE `expense_categories` ENABLE KEYS */;
DROP TABLE IF EXISTS `followups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `followups` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `lead_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `due_at` datetime NOT NULL,
  `notes` varchar(500) DEFAULT NULL,
  `status` enum('pending','done','cancelled') NOT NULL DEFAULT 'pending',
  `outcome` varchar(255) DEFAULT NULL,
  `done_at` datetime DEFAULT NULL,
  `reminded_at` datetime DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_fu_due` (`status`,`due_at`),
  KEY `idx_fu_user` (`user_id`),
  KEY `idx_fu_lead` (`lead_id`),
  CONSTRAINT `fk_fu_lead` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_fu_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `followups` DISABLE KEYS */;
/*!40000 ALTER TABLE `followups` ENABLE KEYS */;
DROP TABLE IF EXISTS `fuel_types`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `fuel_types` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(40) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `fuel_types` DISABLE KEYS */;
INSERT INTO `fuel_types` VALUES
(1,'Petrol',1),
(2,'Diesel',1),
(3,'CNG',1),
(4,'LPG',1),
(5,'Electric',1),
(6,'Petrol Hybrid',1),
(7,'Petrol + CNG',1);
/*!40000 ALTER TABLE `fuel_types` ENABLE KEYS */;
DROP TABLE IF EXISTS `id_sequences`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `id_sequences` (
  `name` varchar(30) NOT NULL,
  `prefix` varchar(10) NOT NULL,
  `next_val` int(10) unsigned NOT NULL DEFAULT 1,
  `pad` tinyint(3) unsigned NOT NULL DEFAULT 5,
  PRIMARY KEY (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `id_sequences` DISABLE KEYS */;
INSERT INTO `id_sequences` VALUES
('booking','BK',1,5),
('employee','EMP',10,3),
('enquiry','EQ',1,5),
('expense','EX',1,5),
('inspection','IN',1,5),
('lead','LD',1,5),
('listing','LS',1,5),
('pickup','PK',1,5),
('purchase','PU',1,5),
('receipt','RC',1,5),
('sale','SL',1,5),
('stock','ST',1,5),
('voucher','PV',1,5);
/*!40000 ALTER TABLE `id_sequences` ENABLE KEYS */;
DROP TABLE IF EXISTS `inspection_checklist`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inspection_checklist` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `section` enum('exterior','interior','mechanical') NOT NULL,
  `item` varchar(80) NOT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_check` (`section`,`item`)
) ENGINE=InnoDB AUTO_INCREMENT=33 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `inspection_checklist` DISABLE KEYS */;
INSERT INTO `inspection_checklist` VALUES
(1,'exterior','Front Bumper',0,1),
(2,'exterior','Rear Bumper',1,1),
(3,'exterior','Bonnet',2,1),
(4,'exterior','Doors',3,1),
(5,'exterior','Roof',4,1),
(6,'exterior','Dicky / Boot',5,1),
(7,'exterior','Windshield',6,1),
(8,'exterior','Windows',7,1),
(9,'exterior','Headlights',8,1),
(10,'exterior','Tail Lights',9,1),
(11,'exterior','Tyres',10,1),
(12,'exterior','Alloy Wheels',11,1),
(13,'exterior','Rust & Corrosion',12,1),
(14,'exterior','Accident Damage',13,1),
(15,'interior','Dashboard',0,1),
(16,'interior','Seats',1,1),
(17,'interior','Steering',2,1),
(18,'interior','AC',3,1),
(19,'interior','Infotainment',4,1),
(20,'interior','Electrical Systems',5,1),
(21,'interior','Interior Condition',6,1),
(22,'mechanical','Engine Condition',0,1),
(23,'mechanical','Gearbox',1,1),
(24,'mechanical','Clutch',2,1),
(25,'mechanical','Suspension',3,1),
(26,'mechanical','Brakes',4,1),
(27,'mechanical','Battery',5,1),
(28,'mechanical','Radiator',6,1),
(29,'mechanical','Exhaust',7,1),
(30,'mechanical','Engine Starting',8,1),
(31,'mechanical','Leakage',9,1),
(32,'mechanical','Mechanical Faults',10,1);
/*!40000 ALTER TABLE `inspection_checklist` ENABLE KEYS */;
DROP TABLE IF EXISTS `inspection_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inspection_items` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `inspection_id` int(10) unsigned NOT NULL,
  `checklist_id` int(10) unsigned DEFAULT NULL,
  `section` varchar(20) NOT NULL,
  `item` varchar(80) NOT NULL,
  `rating` enum('good','average','poor','damaged','na') NOT NULL DEFAULT 'na',
  `remarks` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ii` (`inspection_id`,`section`,`item`),
  CONSTRAINT `fk_ii_ins` FOREIGN KEY (`inspection_id`) REFERENCES `inspections` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `inspection_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `inspection_items` ENABLE KEYS */;
DROP TABLE IF EXISTS `inspection_photos`;
/*!50001 DROP VIEW IF EXISTS `inspection_photos`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8mb4;
/*!50001 CREATE VIEW `inspection_photos` AS SELECT
 1 AS `id`,
  1 AS `inspection_id`,
  1 AS `category`,
  1 AS `phase`,
  1 AS `file_path`,
  1 AS `mime`,
  1 AS `remarks`,
  1 AS `uploaded_by`,
  1 AS `created_at` */;
SET character_set_client = @saved_cs_client;
DROP TABLE IF EXISTS `inspections`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inspections` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `inspection_code` varchar(20) NOT NULL,
  `lead_id` int(10) unsigned NOT NULL,
  `booking_id` int(10) unsigned DEFAULT NULL,
  `inspector_id` int(10) unsigned DEFAULT NULL,
  `reg_no` varchar(15) DEFAULT NULL,
  `brand_id` int(10) unsigned DEFAULT NULL,
  `model_id` int(10) unsigned DEFAULT NULL,
  `mfg_year` smallint(6) DEFAULT NULL,
  `fuel_type_id` int(10) unsigned DEFAULT NULL,
  `odometer` int(10) unsigned DEFAULT NULL,
  `chassis_no` varchar(30) DEFAULT NULL,
  `engine_no` varchar(30) DEFAULT NULL,
  `vehicle_location` varchar(255) DEFAULT NULL,
  `rc_original` enum('yes','no','duplicate') DEFAULT NULL,
  `insurance` enum('active','expired','none') DEFAULT NULL,
  `puc` enum('valid','expired','none') DEFAULT NULL,
  `hypothecation` enum('none','active','cleared') DEFAULT NULL,
  `owner_count` tinyint(3) unsigned DEFAULT NULL,
  `seller_id_verified` tinyint(1) NOT NULL DEFAULT 0,
  `pending_challans` decimal(10,2) DEFAULT NULL,
  `other_documents` varchar(255) DEFAULT NULL,
  `overall_rating` enum('excellent','good','average','poor','scrap') DEFAULT NULL,
  `damage_map` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL COMMENT 'Array of damaged panel keys' CHECK (json_valid(`damage_map`)),
  `estimated_price` decimal(12,2) DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `inspector_signature` varchar(255) DEFAULT NULL,
  `customer_signature` varchar(255) DEFAULT NULL,
  `lat` decimal(10,7) DEFAULT NULL,
  `lng` decimal(10,7) DEFAULT NULL,
  `status` enum('draft','submitted','reviewed') NOT NULL DEFAULT 'draft',
  `submitted_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `inspection_code` (`inspection_code`),
  KEY `idx_ins_lead` (`lead_id`),
  KEY `idx_ins_inspector` (`inspector_id`),
  KEY `idx_ins_status` (`status`),
  KEY `fk_ins_booking` (`booking_id`),
  CONSTRAINT `fk_ins_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ins_inspector` FOREIGN KEY (`inspector_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ins_lead` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `inspections` DISABLE KEYS */;
/*!40000 ALTER TABLE `inspections` ENABLE KEYS */;
DROP TABLE IF EXISTS `inventory`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `stock_code` varchar(20) NOT NULL,
  `purchase_id` int(10) unsigned NOT NULL,
  `vehicle_id` int(10) unsigned NOT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `location` varchar(160) DEFAULT NULL,
  `odometer` int(10) unsigned DEFAULT NULL,
  `purchase_price` decimal(12,2) NOT NULL DEFAULT 0.00,
  `status` enum('purchased','pickup_pending','received','under_inspection','under_repair','ready','listed','reserved','sold','scrapped','on_hold') NOT NULL DEFAULT 'received',
  `purchase_date` date DEFAULT NULL,
  `entry_date` date NOT NULL,
  `sold_date` date DEFAULT NULL,
  `notes` varchar(500) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `stock_code` (`stock_code`),
  UNIQUE KEY `purchase_id` (`purchase_id`),
  KEY `idx_inv_status` (`status`),
  KEY `idx_inv_branch` (`branch_id`),
  KEY `idx_inv_entry` (`entry_date`),
  KEY `fk_inv_vehicle` (`vehicle_id`),
  CONSTRAINT `fk_inv_branch` FOREIGN KEY (`branch_id`) REFERENCES `branches` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_inv_pur` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`),
  CONSTRAINT `fk_inv_vehicle` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicle_master` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `inventory` DISABLE KEYS */;
/*!40000 ALTER TABLE `inventory` ENABLE KEYS */;
DROP TABLE IF EXISTS `inventory_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `inventory_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `action` varchar(40) NOT NULL,
  `details` varchar(500) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_ih_inv` (`inventory_id`),
  CONSTRAINT `fk_ih_inv` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `inventory_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `inventory_history` ENABLE KEYS */;
DROP TABLE IF EXISTS `lead_activities`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `lead_activities` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `lead_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `type` varchar(30) NOT NULL COMMENT 'created, assigned, call, followup, status, comment, price, booking, inspection, purchase, document, payment, pickup, merge, edit',
  `title` varchar(200) NOT NULL,
  `details` text DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_la_lead` (`lead_id`,`created_at`),
  KEY `fk_la_user` (`user_id`),
  CONSTRAINT `fk_la_lead` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_la_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `lead_activities` DISABLE KEYS */;
/*!40000 ALTER TABLE `lead_activities` ENABLE KEYS */;
DROP TABLE IF EXISTS `lead_assignments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `lead_assignments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `lead_id` int(10) unsigned NOT NULL,
  `from_user_id` int(10) unsigned DEFAULT NULL,
  `to_user_id` int(10) unsigned DEFAULT NULL,
  `assigned_by` int(10) unsigned DEFAULT NULL,
  `method` enum('manual','bulk','auto','transfer','import','api') NOT NULL DEFAULT 'manual',
  `reason` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_las_lead` (`lead_id`),
  KEY `fk_las_from` (`from_user_id`),
  KEY `fk_las_to` (`to_user_id`),
  KEY `fk_las_by` (`assigned_by`),
  CONSTRAINT `fk_las_by` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_las_from` FOREIGN KEY (`from_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_las_lead` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_las_to` FOREIGN KEY (`to_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `lead_assignments` DISABLE KEYS */;
/*!40000 ALTER TABLE `lead_assignments` ENABLE KEYS */;
DROP TABLE IF EXISTS `lead_sources`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `lead_sources` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `lead_sources` DISABLE KEYS */;
INSERT INTO `lead_sources` VALUES
(1,'Website',1),
(2,'Google Ads',1),
(3,'Meta Ads',1),
(4,'Facebook',1),
(5,'Instagram',1),
(6,'WhatsApp',1),
(7,'Justdial',1),
(8,'IndiaMART',1),
(9,'Phone Call',1),
(10,'Walk-in',1),
(11,'Referral',1),
(12,'Dealer Network',1),
(13,'Organic Search',1),
(14,'Manual Entry',1),
(15,'API Integration',1),
(16,'Other',1);
/*!40000 ALTER TABLE `lead_sources` ENABLE KEYS */;
DROP TABLE IF EXISTS `lead_statuses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `lead_statuses` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(60) NOT NULL,
  `slug` varchar(60) NOT NULL,
  `color` varchar(20) NOT NULL DEFAULT 'slate',
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `stage` enum('open','won','lost') NOT NULL DEFAULT 'open',
  `is_system` tinyint(1) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=23 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `lead_statuses` DISABLE KEYS */;
INSERT INTO `lead_statuses` VALUES
(1,'New Lead','new','blue',10,'open',1,1),
(2,'Assigned','assigned','indigo',20,'open',1,1),
(3,'Not Contacted','not_contacted','slate',30,'open',1,1),
(4,'Contacted','contacted','cyan',40,'open',1,1),
(5,'Interested','interested','teal',50,'open',1,1),
(6,'Follow-up Required','followup','amber',60,'open',1,1),
(7,'Inspection Scheduled','inspection_scheduled','violet',70,'open',1,1),
(8,'Inspection Completed','inspection_completed','violet',80,'open',1,1),
(9,'Price Quoted','price_quoted','orange',90,'open',1,1),
(10,'Negotiation','negotiation','orange',100,'open',1,1),
(11,'Purchase Approved','purchase_approved','emerald',110,'open',1,1),
(12,'Booking Confirmed','booking_confirmed','emerald',120,'open',1,1),
(13,'Payment Pending','payment_pending','amber',130,'open',1,1),
(14,'Purchased','purchased','green',140,'open',1,1),
(15,'Pickup Pending','pickup_pending','amber',150,'open',1,1),
(16,'Vehicle Picked Up','picked_up','green',160,'open',1,1),
(17,'Documentation Pending','documentation_pending','amber',170,'open',1,1),
(18,'Closed Won','closed_won','green',180,'won',1,1),
(19,'Closed Lost','closed_lost','red',190,'lost',1,1),
(20,'Not Interested','not_interested','red',200,'lost',1,1),
(21,'Duplicate Lead','duplicate','slate',210,'lost',1,1),
(22,'Invalid Number','invalid','slate',220,'lost',1,1);
/*!40000 ALTER TABLE `lead_statuses` ENABLE KEYS */;
DROP TABLE IF EXISTS `leads`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `leads` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `lead_code` varchar(20) NOT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `source_id` int(10) unsigned DEFAULT NULL,
  `campaign` varchar(120) DEFAULT NULL,
  `ad_set` varchar(120) DEFAULT NULL,
  `ad_name` varchar(120) DEFAULT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `assigned_to` int(10) unsigned DEFAULT NULL,
  `team_leader_id` int(10) unsigned DEFAULT NULL,
  `status_id` int(10) unsigned NOT NULL,
  `priority` enum('high','medium','low') NOT NULL DEFAULT 'medium',
  `reg_no` varchar(15) DEFAULT NULL,
  `brand_id` int(10) unsigned DEFAULT NULL,
  `model_id` int(10) unsigned DEFAULT NULL,
  `variant_id` int(10) unsigned DEFAULT NULL,
  `mfg_year` smallint(6) DEFAULT NULL,
  `reg_year` smallint(6) DEFAULT NULL,
  `fuel_type_id` int(10) unsigned DEFAULT NULL,
  `transmission_id` int(10) unsigned DEFAULT NULL,
  `category_id` int(10) unsigned DEFAULT NULL,
  `km_driven` int(10) unsigned DEFAULT NULL,
  `vehicle_condition` enum('running','not_running','accidental','scrap','good','average') DEFAULT NULL,
  `insurance_status` enum('active','expired','none','unknown') DEFAULT NULL,
  `rc_available` enum('yes','no','lost','duplicate') DEFAULT NULL,
  `vehicle_location` varchar(255) DEFAULT NULL,
  `area` varchar(80) DEFAULT NULL,
  `expected_price` decimal(12,2) DEFAULT NULL,
  `customer_remarks` text DEFAULT NULL,
  `internal_notes` text DEFAULT NULL,
  `custom_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`custom_data`)),
  `last_contact_at` datetime DEFAULT NULL,
  `next_followup_at` datetime DEFAULT NULL,
  `merged_into` int(10) unsigned DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `lead_code` (`lead_code`),
  KEY `idx_leads_status` (`status_id`),
  KEY `idx_leads_assigned` (`assigned_to`),
  KEY `idx_leads_branch` (`branch_id`),
  KEY `idx_leads_source` (`source_id`),
  KEY `idx_leads_created` (`created_at`),
  KEY `idx_leads_followup` (`next_followup_at`),
  KEY `idx_leads_reg` (`reg_no`),
  KEY `idx_leads_brand` (`brand_id`),
  KEY `fk_leads_customer` (`customer_id`),
  KEY `fk_leads_tl` (`team_leader_id`),
  KEY `fk_leads_model` (`model_id`),
  KEY `fk_leads_variant` (`variant_id`),
  KEY `fk_leads_fuel` (`fuel_type_id`),
  KEY `fk_leads_trans` (`transmission_id`),
  KEY `fk_leads_cat` (`category_id`),
  KEY `fk_leads_merged` (`merged_into`),
  CONSTRAINT `fk_leads_assigned` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_branch` FOREIGN KEY (`branch_id`) REFERENCES `branches` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_brand` FOREIGN KEY (`brand_id`) REFERENCES `car_brands` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_cat` FOREIGN KEY (`category_id`) REFERENCES `vehicle_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_leads_fuel` FOREIGN KEY (`fuel_type_id`) REFERENCES `fuel_types` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_merged` FOREIGN KEY (`merged_into`) REFERENCES `leads` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_model` FOREIGN KEY (`model_id`) REFERENCES `car_models` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_source` FOREIGN KEY (`source_id`) REFERENCES `lead_sources` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_status` FOREIGN KEY (`status_id`) REFERENCES `lead_statuses` (`id`),
  CONSTRAINT `fk_leads_tl` FOREIGN KEY (`team_leader_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_trans` FOREIGN KEY (`transmission_id`) REFERENCES `transmissions` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_leads_variant` FOREIGN KEY (`variant_id`) REFERENCES `car_variants` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `leads` DISABLE KEYS */;
/*!40000 ALTER TABLE `leads` ENABLE KEYS */;
DROP TABLE IF EXISTS `login_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned DEFAULT NULL,
  `email` varchar(160) NOT NULL,
  `ip` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `success` tinyint(1) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_lh_email_time` (`email`,`created_at`),
  KEY `idx_lh_ip_time` (`ip`,`created_at`),
  KEY `idx_lh_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `login_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `login_history` ENABLE KEYS */;
DROP TABLE IF EXISTS `message_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `message_log` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `channel` enum('whatsapp','sms','email') NOT NULL,
  `recipient` varchar(160) NOT NULL,
  `subject` varchar(200) DEFAULT NULL,
  `body` text NOT NULL,
  `status` enum('queued','sent','failed','opened_link') NOT NULL DEFAULT 'queued',
  `response` varchar(500) DEFAULT NULL,
  `related_type` varchar(30) DEFAULT NULL,
  `related_id` int(10) unsigned DEFAULT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_ml_time` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `message_log` DISABLE KEYS */;
/*!40000 ALTER TABLE `message_log` ENABLE KEYS */;
DROP TABLE IF EXISTS `notification_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notification_templates` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `event` varchar(40) NOT NULL,
  `channel` enum('inapp','whatsapp','sms','email') NOT NULL,
  `subject` varchar(200) DEFAULT NULL,
  `body` text NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_nt` (`event`,`channel`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `notification_templates` DISABLE KEYS */;
INSERT INTO `notification_templates` VALUES
(1,'lead_assigned','inapp','New lead assigned','Lead {lead_code} ({customer_name}, {vehicle}) has been assigned to you.',1),
(2,'followup_due','inapp','Follow-up due','Follow-up with {customer_name} for {lead_code} is due at {due_at}.',1),
(3,'booking_confirmed','whatsapp',NULL,'Hello {customer_name}, your vehicle inspection ({booking_code}) is confirmed for {slot}. Our inspector {inspector} will visit {address}. – {company}',1),
(4,'booking_confirmed','inapp','Booking confirmed','Booking {booking_code} confirmed for {slot}.',1),
(5,'inspection_assigned','inapp','Inspection assigned','You have an inspection {booking_code} on {slot} at {address}.',1),
(6,'inspection_completed','inapp','Inspection submitted','Inspection {inspection_code} for {lead_code} submitted. Estimated price {price}.',1),
(7,'purchase_approval_request','inapp','Purchase approval needed','Purchase {purchase_code} needs approval at {price}.',1),
(8,'purchase_approved','inapp','Purchase approved','Purchase {purchase_code} approved at {price}.',1),
(9,'payment_pending','inapp','Payment awaiting approval','Payment {voucher_code} of {amount} for {purchase_code} awaits approval.',1),
(10,'pickup_assigned','inapp','Pickup assigned','Pickup {pickup_code} scheduled for {slot}.',1),
(11,'documentation_pending','inapp','Documents pending','{count} documents pending for {purchase_code}.',1),
(12,'resale_enquiry','inapp','New resale enquiry','New enquiry {enquiry_code} from {buyer_name}.',1),
(13,'token_received','inapp','Token received','Token of {amount} received for {sale_code}.',1),
(14,'vehicle_sold','inapp','Vehicle sold','{stock_code} sold to {buyer_name} for {price}.',1),
(15,'payment_receipt','whatsapp',NULL,'Dear {customer_name}, we have paid {amount} against vehicle {reg_no} (Ref {voucher_code}). Thank you – {company}',1);
/*!40000 ALTER TABLE `notification_templates` ENABLE KEYS */;
DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `event` varchar(40) NOT NULL,
  `title` varchar(200) NOT NULL,
  `body` varchar(500) DEFAULT NULL,
  `link` varchar(255) DEFAULT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_notif_user` (`user_id`,`is_read`,`created_at`),
  CONSTRAINT `fk_notif_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_methods`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_methods` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(40) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_methods` DISABLE KEYS */;
INSERT INTO `payment_methods` VALUES
(1,'UPI',1),
(2,'IMPS',1),
(3,'NEFT',1),
(4,'RTGS',1),
(5,'Bank Transfer',1),
(6,'Cheque',1),
(7,'Cash',1),
(8,'Other',1);
/*!40000 ALTER TABLE `payment_methods` ENABLE KEYS */;
DROP TABLE IF EXISTS `permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `module` varchar(40) NOT NULL,
  `action` varchar(20) NOT NULL,
  `label` varchar(120) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_perm` (`module`,`action`)
) ENGINE=InnoDB AUTO_INCREMENT=78 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `permissions` DISABLE KEYS */;
INSERT INTO `permissions` VALUES
(1,'dashboard','view','Dashboard – View dashboard'),
(2,'leads','view','Leads – View'),
(3,'leads','create','Leads – Create / import'),
(4,'leads','edit','Leads – Edit & update status'),
(5,'leads','delete','Leads – Delete (to trash)'),
(6,'leads','assign','Leads – Assign / transfer / bulk'),
(7,'leads','merge','Leads – Merge duplicates'),
(8,'leads','export','Leads – Export'),
(9,'followups','view','Follow-ups & calls – View'),
(10,'followups','create','Follow-ups & calls – Log calls / schedule'),
(11,'followups','edit','Follow-ups & calls – Complete / edit'),
(12,'bookings','view','Bookings – View'),
(13,'bookings','create','Bookings – Create'),
(14,'bookings','edit','Bookings – Edit / reschedule / status'),
(15,'bookings','approve','Bookings – Confirm & assign inspector'),
(16,'bookings','delete','Bookings – Cancel'),
(17,'inspections','view','Inspections – View'),
(18,'inspections','create','Inspections – Start inspection'),
(19,'inspections','edit','Inspections – Edit draft'),
(20,'inspections','approve','Inspections – Review / reopen submitted'),
(21,'purchases','view','Purchases – View'),
(22,'purchases','create','Purchases – Create'),
(23,'purchases','edit','Purchases – Edit / negotiate'),
(24,'purchases','approve','Purchases – Approve price'),
(25,'purchases','delete','Purchases – Cancel'),
(26,'purchases','export','Purchases – Export'),
(27,'payments','view','Purchase payments – View'),
(28,'payments','create','Purchase payments – Record payment'),
(29,'payments','approve','Purchase payments – Approve payment'),
(30,'payments','export','Purchase payments – Export'),
(31,'pickups','view','Pickups – View'),
(32,'pickups','create','Pickups – Schedule'),
(33,'pickups','edit','Pickups – Update status'),
(34,'documents','view','Vehicle documents – View checklist'),
(35,'documents','create','Vehicle documents – Upload'),
(36,'documents','approve','Vehicle documents – Verify / reject'),
(37,'documents','download','Vehicle documents – Open / download files'),
(38,'inventory','view','Inventory – View'),
(39,'inventory','create','Inventory – Add vehicle cost'),
(40,'inventory','edit','Inventory – Edit / status / transfer'),
(41,'inventory','export','Inventory – Export'),
(42,'resale','view','Resale listings & buyers – View'),
(43,'resale','create','Resale listings & buyers – Create'),
(44,'resale','edit','Resale listings & buyers – Edit'),
(45,'resale','delete','Resale listings & buyers – Delete'),
(46,'resale','export','Resale listings & buyers – Export'),
(47,'sales','view','Sales – View'),
(48,'sales','create','Sales – Book sale / record payment'),
(49,'sales','edit','Sales – Deliver / update'),
(50,'sales','approve','Sales – Cancel sale'),
(51,'sales','export','Sales – Export'),
(52,'expenses','view','Expenses – View'),
(53,'expenses','create','Expenses – Create'),
(54,'expenses','approve','Expenses – Approve / reject'),
(55,'expenses','delete','Expenses – Delete'),
(56,'expenses','export','Expenses – Export'),
(57,'finance','view','Financial access – See prices, payments, costs & profit'),
(58,'reports','view','Reports – View'),
(59,'reports','export','Reports – Export / print'),
(60,'commissions','view','Commission & targets – View'),
(61,'commissions','edit','Commission & targets – Rules & targets'),
(62,'commissions','approve','Commission & targets – Approve / mark paid'),
(63,'employees','view','Employees – View'),
(64,'employees','create','Employees – Create'),
(65,'employees','edit','Employees – Edit / permissions'),
(66,'employees','delete','Employees – Deactivate'),
(67,'masters','view','Masters (brands, statuses…) – View'),
(68,'masters','edit','Masters (brands, statuses…) – Manage'),
(69,'settings','view','Settings – View'),
(70,'settings','edit','Settings – Change'),
(71,'integrations','view','API & integrations – View'),
(72,'integrations','edit','API & integrations – Manage keys & rules'),
(73,'audit','view','Audit & login logs – View'),
(74,'backup','view','Backup & restore – View'),
(75,'backup','create','Backup & restore – Create / restore'),
(76,'trash','view','Trash – View'),
(77,'trash','restore','Trash – Restore');
/*!40000 ALTER TABLE `permissions` ENABLE KEYS */;
DROP TABLE IF EXISTS `pickups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `pickups` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `pickup_code` varchar(20) NOT NULL,
  `purchase_id` int(10) unsigned NOT NULL,
  `driver_name` varchar(80) DEFAULT NULL,
  `driver_mobile` varchar(15) DEFAULT NULL,
  `team` varchar(80) DEFAULT NULL,
  `assigned_to` int(10) unsigned DEFAULT NULL,
  `scheduled_date` datetime DEFAULT NULL,
  `actual_date` datetime DEFAULT NULL,
  `pickup_location` varchar(255) DEFAULT NULL,
  `yard_branch_id` int(10) unsigned DEFAULT NULL,
  `condition_notes` varchar(500) DEFAULT NULL,
  `cost` decimal(12,2) DEFAULT NULL COMMENT 'Pickup/towing cost, allocated to the stock vehicle on delivery',
  `status` enum('pending','scheduled','assigned','on_the_way','collected','delivered','completed','failed') NOT NULL DEFAULT 'pending',
  `lat` decimal(10,7) DEFAULT NULL,
  `lng` decimal(10,7) DEFAULT NULL,
  `remarks` varchar(500) DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `pickup_code` (`pickup_code`),
  KEY `idx_pk_status` (`status`),
  KEY `fk_pk_pur` (`purchase_id`),
  KEY `fk_pk_yard` (`yard_branch_id`),
  KEY `fk_pk_user` (`assigned_to`),
  CONSTRAINT `fk_pk_pur` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`),
  CONSTRAINT `fk_pk_user` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pk_yard` FOREIGN KEY (`yard_branch_id`) REFERENCES `branches` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `pickups` DISABLE KEYS */;
/*!40000 ALTER TABLE `pickups` ENABLE KEYS */;
DROP TABLE IF EXISTS `purchase_approvals`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_approvals` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `purchase_id` int(10) unsigned NOT NULL,
  `requested_by` int(10) unsigned DEFAULT NULL,
  `requested_price` decimal(12,2) NOT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `decided_by` int(10) unsigned DEFAULT NULL,
  `approved_price` decimal(12,2) DEFAULT NULL,
  `remarks` varchar(500) DEFAULT NULL,
  `decided_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_pa_status` (`status`),
  KEY `fk_pa_pur` (`purchase_id`),
  KEY `fk_pa_req` (`requested_by`),
  KEY `fk_pa_dec` (`decided_by`),
  CONSTRAINT `fk_pa_dec` FOREIGN KEY (`decided_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pa_pur` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pa_req` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `purchase_approvals` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_approvals` ENABLE KEYS */;
DROP TABLE IF EXISTS `purchase_payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_payments` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `voucher_code` varchar(20) NOT NULL,
  `purchase_id` int(10) unsigned NOT NULL,
  `payment_type` enum('booking','advance','balance','refund') NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `method` varchar(40) NOT NULL,
  `txn_id` varchar(80) DEFAULT NULL,
  `bank_ref` varchar(80) DEFAULT NULL,
  `paid_on` date NOT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `approved_by` int(10) unsigned DEFAULT NULL,
  `approved_at` datetime DEFAULT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `voucher_code` (`voucher_code`),
  KEY `idx_pp_pur` (`purchase_id`),
  KEY `idx_pp_status` (`status`,`paid_on`),
  KEY `fk_pp_appr` (`approved_by`),
  CONSTRAINT `fk_pp_appr` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pp_pur` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `purchase_payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_payments` ENABLE KEYS */;
DROP TABLE IF EXISTS `purchase_price_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_price_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `purchase_id` int(10) unsigned NOT NULL,
  `field` varchar(30) NOT NULL,
  `old_value` decimal(12,2) DEFAULT NULL,
  `new_value` decimal(12,2) DEFAULT NULL,
  `reason` varchar(255) DEFAULT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_pph` (`purchase_id`),
  CONSTRAINT `fk_pph_pur` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `purchase_price_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_price_history` ENABLE KEYS */;
DROP TABLE IF EXISTS `purchases`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchases` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `purchase_code` varchar(20) NOT NULL,
  `lead_id` int(10) unsigned NOT NULL,
  `booking_id` int(10) unsigned DEFAULT NULL,
  `inspection_id` int(10) unsigned DEFAULT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `vehicle_id` int(10) unsigned NOT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `inspector_id` int(10) unsigned DEFAULT NULL,
  `purchase_manager_id` int(10) unsigned DEFAULT NULL,
  `quoted_price` decimal(12,2) NOT NULL DEFAULT 0.00,
  `negotiated_price` decimal(12,2) NOT NULL DEFAULT 0.00,
  `approved_price` decimal(12,2) DEFAULT NULL,
  `booking_amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `purchase_date` date DEFAULT NULL,
  `pickup_date` date DEFAULT NULL,
  `pickup_location` varchar(255) DEFAULT NULL,
  `status` enum('draft','pending_approval','approved','rejected','booked','part_paid','paid','completed','cancelled') NOT NULL DEFAULT 'draft',
  `is_locked` tinyint(1) NOT NULL DEFAULT 0,
  `cancel_reason` varchar(255) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `purchase_code` (`purchase_code`),
  KEY `idx_pur_status` (`status`),
  KEY `idx_pur_date` (`purchase_date`),
  KEY `idx_pur_branch` (`branch_id`),
  KEY `idx_pur_pm` (`purchase_manager_id`),
  KEY `fk_pur_lead` (`lead_id`),
  KEY `fk_pur_booking` (`booking_id`),
  KEY `fk_pur_ins` (`inspection_id`),
  KEY `fk_pur_cust` (`customer_id`),
  KEY `fk_pur_vehicle` (`vehicle_id`),
  KEY `fk_pur_inspector` (`inspector_id`),
  CONSTRAINT `fk_pur_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pur_branch` FOREIGN KEY (`branch_id`) REFERENCES `branches` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pur_cust` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_pur_ins` FOREIGN KEY (`inspection_id`) REFERENCES `inspections` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pur_inspector` FOREIGN KEY (`inspector_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pur_lead` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`),
  CONSTRAINT `fk_pur_pm` FOREIGN KEY (`purchase_manager_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pur_vehicle` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicle_master` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `purchases` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchases` ENABLE KEYS */;
DROP TABLE IF EXISTS `resale_activities`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `resale_activities` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `resale_lead_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `type` varchar(30) NOT NULL,
  `title` varchar(200) NOT NULL,
  `details` text DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_ra` (`resale_lead_id`),
  CONSTRAINT `fk_ra_lead` FOREIGN KEY (`resale_lead_id`) REFERENCES `resale_leads` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `resale_activities` DISABLE KEYS */;
/*!40000 ALTER TABLE `resale_activities` ENABLE KEYS */;
DROP TABLE IF EXISTS `resale_bookings`;
/*!50001 DROP VIEW IF EXISTS `resale_bookings`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8mb4;
/*!50001 CREATE VIEW `resale_bookings` AS SELECT
 1 AS `id`,
  1 AS `sale_code`,
  1 AS `listing_id`,
  1 AS `inventory_id`,
  1 AS `buyer_id`,
  1 AS `final_price`,
  1 AS `token_amount`,
  1 AS `status`,
  1 AS `booking_date`,
  1 AS `delivery_date` */;
SET character_set_client = @saved_cs_client;
DROP TABLE IF EXISTS `resale_leads`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `resale_leads` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `enquiry_code` varchar(20) NOT NULL,
  `buyer_id` int(10) unsigned NOT NULL,
  `listing_id` int(10) unsigned DEFAULT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `budget` decimal(12,2) DEFAULT NULL,
  `source_id` int(10) unsigned DEFAULT NULL,
  `assigned_to` int(10) unsigned DEFAULT NULL,
  `status` enum('new','contacted','interested','visit_scheduled','test_drive','negotiation','token_received','booked','payment_pending','payment_completed','delivery_pending','delivered','cancelled') NOT NULL DEFAULT 'new',
  `offered_price` decimal(12,2) DEFAULT NULL,
  `next_followup_at` datetime DEFAULT NULL,
  `visit_at` datetime DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `enquiry_code` (`enquiry_code`),
  KEY `idx_rlead_status` (`status`),
  KEY `idx_rlead_assigned` (`assigned_to`),
  KEY `fk_rlead_buyer` (`buyer_id`),
  KEY `fk_rlead_listing` (`listing_id`),
  KEY `fk_rlead_source` (`source_id`),
  CONSTRAINT `fk_rlead_buyer` FOREIGN KEY (`buyer_id`) REFERENCES `buyers` (`id`),
  CONSTRAINT `fk_rlead_listing` FOREIGN KEY (`listing_id`) REFERENCES `resale_listings` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_rlead_source` FOREIGN KEY (`source_id`) REFERENCES `lead_sources` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_rlead_user` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `resale_leads` DISABLE KEYS */;
/*!40000 ALTER TABLE `resale_leads` ENABLE KEYS */;
DROP TABLE IF EXISTS `resale_listings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `resale_listings` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `listing_code` varchar(20) NOT NULL,
  `inventory_id` int(10) unsigned NOT NULL,
  `title` varchar(160) NOT NULL,
  `selling_price` decimal(12,2) NOT NULL,
  `min_price` decimal(12,2) DEFAULT NULL COMMENT 'Lowest negotiable price',
  `vehicle_condition` varchar(80) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `repair_summary` text DEFAULT NULL,
  `status` enum('draft','active','reserved','sold','withdrawn') NOT NULL DEFAULT 'active',
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `listing_code` (`listing_code`),
  KEY `idx_rl_status` (`status`),
  KEY `fk_rl_inv` (`inventory_id`),
  CONSTRAINT `fk_rl_inv` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `resale_listings` DISABLE KEYS */;
/*!40000 ALTER TABLE `resale_listings` ENABLE KEYS */;
DROP TABLE IF EXISTS `role_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_permissions` (
  `role_id` int(10) unsigned NOT NULL,
  `permission_id` int(10) unsigned NOT NULL,
  PRIMARY KEY (`role_id`,`permission_id`),
  KEY `fk_rp_perm` (`permission_id`),
  CONSTRAINT `fk_rp_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `role_permissions` DISABLE KEYS */;
INSERT INTO `role_permissions` VALUES
(1,1),
(1,2),
(1,3),
(1,4),
(1,5),
(1,6),
(1,7),
(1,8),
(1,9),
(1,10),
(1,11),
(1,12),
(1,13),
(1,14),
(1,15),
(1,16),
(1,17),
(1,18),
(1,19),
(1,20),
(1,21),
(1,22),
(1,23),
(1,24),
(1,25),
(1,26),
(1,27),
(1,28),
(1,29),
(1,30),
(1,31),
(1,32),
(1,33),
(1,34),
(1,35),
(1,36),
(1,37),
(1,38),
(1,39),
(1,40),
(1,41),
(1,42),
(1,43),
(1,44),
(1,45),
(1,46),
(1,47),
(1,48),
(1,49),
(1,50),
(1,51),
(1,52),
(1,53),
(1,54),
(1,55),
(1,56),
(1,57),
(1,58),
(1,59),
(1,60),
(1,61),
(1,62),
(1,63),
(1,64),
(1,65),
(1,66),
(1,67),
(1,68),
(1,69),
(1,70),
(1,71),
(1,72),
(1,73),
(1,74),
(1,75),
(1,76),
(1,77),
(2,1),
(2,2),
(2,3),
(2,4),
(2,5),
(2,6),
(2,7),
(2,8),
(2,9),
(2,10),
(2,11),
(2,12),
(2,13),
(2,14),
(2,15),
(2,16),
(2,17),
(2,18),
(2,19),
(2,20),
(2,21),
(2,22),
(2,23),
(2,26),
(2,27),
(2,31),
(2,32),
(2,33),
(2,34),
(2,35),
(2,36),
(2,37),
(2,38),
(2,39),
(2,40),
(2,41),
(2,42),
(2,43),
(2,44),
(2,45),
(2,46),
(2,47),
(2,48),
(2,49),
(2,51),
(2,52),
(2,53),
(2,57),
(2,58),
(2,59),
(2,60),
(2,63),
(2,67),
(2,68),
(2,73),
(2,76),
(3,1),
(3,2),
(3,3),
(3,4),
(3,6),
(3,8),
(3,9),
(3,10),
(3,11),
(3,12),
(3,13),
(3,14),
(3,15),
(3,17),
(3,58),
(3,60),
(4,1),
(4,2),
(4,3),
(4,4),
(4,9),
(4,10),
(4,11),
(4,12),
(4,13),
(4,17),
(5,1),
(5,2),
(5,12),
(5,14),
(5,17),
(5,18),
(5,19),
(6,1),
(6,2),
(6,4),
(6,9),
(6,10),
(6,12),
(6,17),
(6,21),
(6,22),
(6,23),
(6,26),
(6,27),
(6,28),
(6,31),
(6,32),
(6,33),
(6,34),
(6,35),
(6,36),
(6,37),
(6,38),
(6,57),
(6,58),
(7,1),
(7,31),
(7,33),
(7,34),
(7,35),
(7,38),
(7,40),
(7,41),
(7,42),
(7,43),
(7,44),
(7,45),
(7,46),
(7,58),
(8,1),
(8,21),
(8,26),
(8,27),
(8,28),
(8,29),
(8,30),
(8,34),
(8,37),
(8,38),
(8,39),
(8,47),
(8,51),
(8,52),
(8,53),
(8,54),
(8,55),
(8,56),
(8,57),
(8,58),
(8,59),
(8,60),
(8,62),
(9,1),
(9,38),
(9,42),
(9,43),
(9,44),
(9,47),
(9,48),
(9,49);
/*!40000 ALTER TABLE `role_permissions` ENABLE KEYS */;
DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `slug` varchar(50) NOT NULL,
  `name` varchar(80) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `data_scope` enum('own','team','branch','all') NOT NULL DEFAULT 'own',
  `is_system` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES
(1,'super_admin','Super Admin / Owner','Complete access to everything','all',1,'2026-11-21 18:31:20'),
(2,'admin','Admin / Operations Manager','Runs operations for assigned branches','branch',1,'2026-11-21 18:31:20'),
(3,'team_leader','Team Leader','Distributes and monitors team leads','team',1,'2026-11-21 18:31:20'),
(4,'sales_exec','Sales Executive / Lead Manager','Calls customers and books inspections','own',1,'2026-11-21 18:31:20'),
(5,'inspector','Inspection Executive','Performs on-site vehicle inspections','own',1,'2026-11-21 18:31:20'),
(6,'purchase_manager','Purchase Manager','Negotiates and manages purchases, payment & pickup','branch',1,'2026-11-21 18:31:20'),
(7,'inventory_manager','Inventory Manager','Yard stock, photos, locations and listings','branch',1,'2026-11-21 18:31:20'),
(8,'accounts_manager','Accounts Manager','Payments, expenses and financial reports','all',1,'2026-11-21 18:31:20'),
(9,'resale_exec','Resale Sales Executive','Sells stock to buyers and dealers','own',1,'2026-11-21 18:31:20');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
DROP TABLE IF EXISTS `sale_payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_payments` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `receipt_code` varchar(20) NOT NULL,
  `sale_id` int(10) unsigned NOT NULL,
  `payment_type` enum('token','advance','balance','refund') NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `method` varchar(40) NOT NULL,
  `txn_id` varchar(80) DEFAULT NULL,
  `bank_ref` varchar(80) DEFAULT NULL,
  `paid_on` date NOT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'approved',
  `approved_by` int(10) unsigned DEFAULT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `receipt_code` (`receipt_code`),
  KEY `idx_sp_sale` (`sale_id`),
  CONSTRAINT `fk_sp_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `sale_payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `sale_payments` ENABLE KEYS */;
DROP TABLE IF EXISTS `sales`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `sale_code` varchar(20) NOT NULL,
  `listing_id` int(10) unsigned DEFAULT NULL,
  `inventory_id` int(10) unsigned NOT NULL,
  `lock_inventory_id` int(10) unsigned DEFAULT NULL,
  `buyer_id` int(10) unsigned NOT NULL,
  `resale_lead_id` int(10) unsigned DEFAULT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `sales_exec_id` int(10) unsigned DEFAULT NULL,
  `final_price` decimal(12,2) NOT NULL,
  `token_amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `status` enum('booked','payment_pending','paid','delivered','cancelled') NOT NULL DEFAULT 'booked',
  `booking_date` date NOT NULL,
  `delivery_date` date DEFAULT NULL,
  `delivery_exec_id` int(10) unsigned DEFAULT NULL,
  `buyer_signature` varchar(255) DEFAULT NULL,
  `delivered_at` datetime DEFAULT NULL,
  `cancel_reason` varchar(255) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `sale_code` (`sale_code`),
  UNIQUE KEY `lock_inventory_id` (`lock_inventory_id`),
  KEY `idx_sale_status` (`status`),
  KEY `idx_sale_date` (`booking_date`),
  KEY `idx_sale_exec` (`sales_exec_id`),
  KEY `fk_sale_inv` (`inventory_id`),
  KEY `fk_sale_listing` (`listing_id`),
  KEY `fk_sale_buyer` (`buyer_id`),
  KEY `fk_sale_rlead` (`resale_lead_id`),
  CONSTRAINT `fk_sale_buyer` FOREIGN KEY (`buyer_id`) REFERENCES `buyers` (`id`),
  CONSTRAINT `fk_sale_exec` FOREIGN KEY (`sales_exec_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sale_inv` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`id`),
  CONSTRAINT `fk_sale_listing` FOREIGN KEY (`listing_id`) REFERENCES `resale_listings` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sale_rlead` FOREIGN KEY (`resale_lead_id`) REFERENCES `resale_leads` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `sales` DISABLE KEYS */;
/*!40000 ALTER TABLE `sales` ENABLE KEYS */;
DROP TABLE IF EXISTS `saved_filters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `saved_filters` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `module` varchar(40) NOT NULL,
  `name` varchar(80) NOT NULL,
  `query_string` varchar(1000) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_sf_user` (`user_id`,`module`),
  CONSTRAINT `fk_sf_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `saved_filters` DISABLE KEYS */;
/*!40000 ALTER TABLE `saved_filters` ENABLE KEYS */;
DROP TABLE IF EXISTS `stock_transfers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_transfers` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `inventory_id` int(10) unsigned NOT NULL,
  `from_branch_id` int(10) unsigned DEFAULT NULL,
  `to_branch_id` int(10) unsigned NOT NULL,
  `transfer_date` date NOT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `user_id` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_st_inv` (`inventory_id`),
  KEY `fk_st_to` (`to_branch_id`),
  CONSTRAINT `fk_st_inv` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_st_to` FOREIGN KEY (`to_branch_id`) REFERENCES `branches` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `stock_transfers` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_transfers` ENABLE KEYS */;
DROP TABLE IF EXISTS `system_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_settings` (
  `setting_key` varchar(60) NOT NULL,
  `setting_value` text DEFAULT NULL,
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `system_settings` DISABLE KEYS */;
INSERT INTO `system_settings` VALUES
('agreement_terms','1. The seller confirms that they are the lawful registered owner of the vehicle and that it is free from any undisclosed loan, lien or legal dispute.\n2. All traffic challans, taxes and liabilities up to the date and time of handover are the seller\'s responsibility.\n3. The seller will sign all RTO transfer / deregistration forms required for transfer of ownership or scrapping.\n4. Ownership and risk pass to the company on handover of the vehicle and full payment of the agreed price.',NULL),
('cash_payment_limit','199999',NULL),
('company_address','',NULL),
('company_email','',NULL),
('company_gstin','',NULL),
('company_logo','',NULL),
('company_name','GaadiDesk Auto Pvt. Ltd.',NULL),
('company_phone','',NULL),
('company_tagline','Scrap & used car buying',NULL),
('currency_symbol','₹',NULL),
('financial_year_start','04',NULL),
('google_maps_key','',NULL),
('inventory_aging_alert_days','45',NULL),
('login_lockout_min','15',NULL),
('login_max_attempts','5',NULL),
('low_inventory_threshold','5',NULL),
('mail_from','',NULL),
('max_upload_mb','25',NULL),
('purchase_approval_limit','50000',NULL),
('session_timeout_min','60',NULL),
('sms_api_token','',NULL),
('sms_api_url','',NULL),
('whatsapp_api_token','',NULL),
('whatsapp_api_url','',NULL),
('whatsapp_mode','link',NULL);
/*!40000 ALTER TABLE `system_settings` ENABLE KEYS */;
DROP TABLE IF EXISTS `targets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `targets` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned DEFAULT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `department` varchar(80) DEFAULT NULL,
  `period` char(7) NOT NULL,
  `metric` enum('leads_contacted','inspections','purchases','purchase_value','sales','sales_value') NOT NULL,
  `target_value` decimal(14,2) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_targets_period` (`period`),
  KEY `fk_tg_user` (`user_id`),
  KEY `fk_tg_branch` (`branch_id`),
  CONSTRAINT `fk_tg_branch` FOREIGN KEY (`branch_id`) REFERENCES `branches` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_tg_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `targets` DISABLE KEYS */;
/*!40000 ALTER TABLE `targets` ENABLE KEYS */;
DROP TABLE IF EXISTS `transmissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `transmissions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(40) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `transmissions` DISABLE KEYS */;
INSERT INTO `transmissions` VALUES
(1,'Manual',1),
(2,'Automatic',1),
(3,'AMT',1),
(4,'CVT',1),
(5,'DCT',1),
(6,'iMT',1);
/*!40000 ALTER TABLE `transmissions` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_branches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_branches` (
  `user_id` int(10) unsigned NOT NULL,
  `branch_id` int(10) unsigned NOT NULL,
  PRIMARY KEY (`user_id`,`branch_id`),
  KEY `fk_ub_branch` (`branch_id`),
  CONSTRAINT `fk_ub_branch` FOREIGN KEY (`branch_id`) REFERENCES `branches` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ub_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_branches` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_branches` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_permissions` (
  `user_id` int(10) unsigned NOT NULL,
  `permission_id` int(10) unsigned NOT NULL,
  `allow` tinyint(1) NOT NULL COMMENT '1 = grant, 0 = revoke (overrides role)',
  PRIMARY KEY (`user_id`,`permission_id`),
  KEY `fk_up_perm` (`permission_id`),
  CONSTRAINT `fk_up_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_up_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_permissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_permissions` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_sessions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `session_hash` char(64) NOT NULL,
  `ip` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `last_activity` datetime NOT NULL,
  `revoked` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `session_hash` (`session_hash`),
  KEY `idx_us_user` (`user_id`),
  CONSTRAINT `fk_us_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_sessions` ENABLE KEYS */;
DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `emp_code` varchar(20) NOT NULL,
  `name` varchar(120) NOT NULL,
  `email` varchar(160) NOT NULL,
  `mobile` varchar(15) DEFAULT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role_id` int(10) unsigned NOT NULL,
  `branch_id` int(10) unsigned DEFAULT NULL,
  `team_leader_id` int(10) unsigned DEFAULT NULL,
  `data_scope` enum('own','team','branch','all') DEFAULT NULL COMMENT 'NULL = inherit from role',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `theme` enum('light','dark') NOT NULL DEFAULT 'light',
  `last_login_at` datetime DEFAULT NULL,
  `password_changed_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `emp_code` (`emp_code`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_users_role` (`role_id`),
  KEY `idx_users_branch` (`branch_id`),
  KEY `idx_users_tl` (`team_leader_id`),
  CONSTRAINT `fk_users_branch` FOREIGN KEY (`branch_id`) REFERENCES `branches` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`),
  CONSTRAINT `fk_users_tl` FOREIGN KEY (`team_leader_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES
(1,'EMP-001','Owner','admin@gaadidesk.local',NULL,'$2y$10$qPvCC5kUGf6v2/fY33dXyOlgfjYZyp1fl5EdkRKT1uvRI1c8rYhIa',1,1,NULL,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL),
(2,'EMP-002','Demo Team Leader','team_leader@demo.local',NULL,'$2y$10$6wUWuizhHRDm4YsH3DPYYOEmVXrXIztL.fcNzIOaDmk8sSUofeAMS',3,1,NULL,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL),
(3,'EMP-003','Demo Sales Executive','sales_exec@demo.local',NULL,'$2y$10$aoi6U2EWP3lsQ56/e6HhJuPQ.JuqRXpDEmdap0TWuJLTy3OdcyCN.',4,1,2,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL),
(4,'EMP-004','Demo Inspector','inspector@demo.local',NULL,'$2y$10$5E8Ilaw5.iZ35WEo4PIAB.sROmpfNaLyS/Xu54qTyBiGEA737f7ka',5,1,NULL,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL),
(5,'EMP-005','Demo Purchase Manager','purchase_manager@demo.local',NULL,'$2y$10$uPchcx1Ih0FeCoRucEFmEu3zDXfBYCLSvMTfSIkGubRA5y49IVjlW',6,1,NULL,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL),
(6,'EMP-006','Demo Inventory Manager','inventory_manager@demo.local',NULL,'$2y$10$u8sUJIeVFqDWMpE/8oMDrOwcx9ZjgfB8XV/Q6g8Vp1ZYwACgAiP4i',7,1,NULL,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL),
(7,'EMP-007','Demo Accounts Manager','accounts_manager@demo.local',NULL,'$2y$10$LevejWFBJ.UueHNWt/kNTem2D.kcIrXap8h4Q0tEZSNaOSoNO2wai',8,1,NULL,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL),
(8,'EMP-008','Demo Resale Executive','resale_exec@demo.local',NULL,'$2y$10$k9Sg616mY7G1eCHeK70vxu.HoNud9NrgsTv.m.2V45IbDrXciNeVe',9,1,NULL,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL),
(9,'EMP-009','Demo Operations Manager','admin@demo.local',NULL,'$2y$10$4JR1ykXFUzo1Qq6OKq4n0uEtUp5dp8WiboXsrc/0ZdnbIjwQ55hwW',2,1,NULL,NULL,1,'light',NULL,NULL,'2026-11-21 18:31:20',NULL,NULL);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
DROP TABLE IF EXISTS `vehicle_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `vehicle_categories` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(40) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `vehicle_categories` DISABLE KEYS */;
INSERT INTO `vehicle_categories` VALUES
(1,'Hatchback',1),
(2,'Sedan',1),
(3,'Compact SUV',1),
(4,'SUV',1),
(5,'MUV / MPV',1),
(6,'Van',1),
(7,'Pickup',1),
(8,'Luxury',1),
(9,'Commercial',1);
/*!40000 ALTER TABLE `vehicle_categories` ENABLE KEYS */;
DROP TABLE IF EXISTS `vehicle_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `vehicle_documents` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `purchase_id` int(10) unsigned NOT NULL,
  `document_type_id` int(10) unsigned NOT NULL,
  `status` enum('pending','uploaded','verified','rejected','expired','not_applicable') NOT NULL DEFAULT 'pending',
  `expiry_date` date DEFAULT NULL,
  `verified_by` int(10) unsigned DEFAULT NULL,
  `verified_at` datetime DEFAULT NULL,
  `remarks` varchar(255) DEFAULT NULL,
  `updated_by` int(10) unsigned DEFAULT NULL,
  `updated_at` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_vd` (`purchase_id`,`document_type_id`),
  KEY `idx_vd_status` (`status`),
  KEY `fk_vd_type` (`document_type_id`),
  CONSTRAINT `fk_vd_pur` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_vd_type` FOREIGN KEY (`document_type_id`) REFERENCES `document_types` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `vehicle_documents` DISABLE KEYS */;
/*!40000 ALTER TABLE `vehicle_documents` ENABLE KEYS */;
DROP TABLE IF EXISTS `vehicle_expenses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `vehicle_expenses` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `inventory_id` int(10) unsigned NOT NULL,
  `expense_type` enum('repair','transport','documentation','fuel','pickup','commission','dealer_commission','other') NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `expense_date` date NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `company_expense_id` int(10) unsigned DEFAULT NULL,
  `created_by` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_ve_inv` (`inventory_id`),
  CONSTRAINT `fk_ve_inv` FOREIGN KEY (`inventory_id`) REFERENCES `inventory` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `vehicle_expenses` DISABLE KEYS */;
/*!40000 ALTER TABLE `vehicle_expenses` ENABLE KEYS */;
DROP TABLE IF EXISTS `vehicle_master`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `vehicle_master` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `reg_no` varchar(15) DEFAULT NULL,
  `brand_id` int(10) unsigned DEFAULT NULL,
  `model_id` int(10) unsigned DEFAULT NULL,
  `variant_id` int(10) unsigned DEFAULT NULL,
  `mfg_year` smallint(6) DEFAULT NULL,
  `reg_year` smallint(6) DEFAULT NULL,
  `fuel_type_id` int(10) unsigned DEFAULT NULL,
  `transmission_id` int(10) unsigned DEFAULT NULL,
  `category_id` int(10) unsigned DEFAULT NULL,
  `chassis_no` varchar(30) DEFAULT NULL,
  `engine_no` varchar(30) DEFAULT NULL,
  `color` varchar(30) DEFAULT NULL,
  `owner_count` tinyint(3) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_vm_reg` (`reg_no`),
  KEY `fk_vm_brand` (`brand_id`),
  KEY `fk_vm_model` (`model_id`),
  KEY `fk_vm_variant` (`variant_id`),
  KEY `fk_vm_fuel` (`fuel_type_id`),
  KEY `fk_vm_trans` (`transmission_id`),
  KEY `fk_vm_cat` (`category_id`),
  CONSTRAINT `fk_vm_brand` FOREIGN KEY (`brand_id`) REFERENCES `car_brands` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vm_cat` FOREIGN KEY (`category_id`) REFERENCES `vehicle_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vm_fuel` FOREIGN KEY (`fuel_type_id`) REFERENCES `fuel_types` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vm_model` FOREIGN KEY (`model_id`) REFERENCES `car_models` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vm_trans` FOREIGN KEY (`transmission_id`) REFERENCES `transmissions` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vm_variant` FOREIGN KEY (`variant_id`) REFERENCES `car_variants` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `vehicle_master` DISABLE KEYS */;
/*!40000 ALTER TABLE `vehicle_master` ENABLE KEYS */;
DROP TABLE IF EXISTS `webhook_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `webhook_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `api_key_id` int(10) unsigned DEFAULT NULL,
  `endpoint` varchar(60) NOT NULL,
  `payload` mediumtext DEFAULT NULL,
  `result` varchar(255) DEFAULT NULL,
  `http_code` smallint(6) NOT NULL DEFAULT 200,
  `ip` varchar(45) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_wl_time` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `webhook_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `webhook_logs` ENABLE KEYS */;
/*!50001 DROP VIEW IF EXISTS `inspection_photos`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */

/*!50001 VIEW `inspection_photos` AS select `attachments`.`id` AS `id`,`attachments`.`entity_id` AS `inspection_id`,`attachments`.`category` AS `category`,`attachments`.`phase` AS `phase`,`attachments`.`file_path` AS `file_path`,`attachments`.`mime` AS `mime`,`attachments`.`remarks` AS `remarks`,`attachments`.`uploaded_by` AS `uploaded_by`,`attachments`.`created_at` AS `created_at` from `attachments` where `attachments`.`entity_type` = 'inspection' */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!50001 DROP VIEW IF EXISTS `resale_bookings`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */

/*!50001 VIEW `resale_bookings` AS select `sales`.`id` AS `id`,`sales`.`sale_code` AS `sale_code`,`sales`.`listing_id` AS `listing_id`,`sales`.`inventory_id` AS `inventory_id`,`sales`.`buyer_id` AS `buyer_id`,`sales`.`final_price` AS `final_price`,`sales`.`token_amount` AS `token_amount`,`sales`.`status` AS `status`,`sales`.`booking_date` AS `booking_date`,`sales`.`delivery_date` AS `delivery_date` from `sales` where `sales`.`status` in ('booked','payment_pending') */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

