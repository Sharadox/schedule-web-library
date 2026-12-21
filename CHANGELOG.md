# Changelog

What changed in each version of `@sharadox/schedule-web-library`, newest first.

## 0.2.1

Pins the platform's shared development builds (time-web-library 0.5.0-development.65), so every platform library gets one copy of each.

## 0.2.0

Database errors are read with database-web-library's `databaseErrorCode` (0.8.0); the library's own `database-error-code` export is gone.

## 0.1.0

Appointments for collections, deliveries and installations at an address, booking teams, people and vehicles; conflicts with other bookings, absences, retired vehicles and working hours (in code, and by triggers at commit); slots offered to the client and the client's choice; free slot suggestions on the company's wall clock (the clock changes included); calendar files (RFC 5545); the operations for agents; and the screens (calendar, appointment card, Set Time, Offer Slots, slot picker, Teams, Vehicles, Absences) in English and Portuguese. Started from the Sharadox library template.
