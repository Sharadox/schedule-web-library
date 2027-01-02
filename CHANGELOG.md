# Changelog

What changed in each version of `@sharadox/schedule-web-library`, newest first.

## 0.2.19

Documentation from its JSDoc: documentation.json, llms.txt and a short README, written by documentation-generate; a shorter agent guide.

## 0.2.18

A visit's times never break a word inside: on a narrow screen a time goes onto two lines only between its day, date and hours.

## 0.2.17

interface-web-library 0.5.13: on a phone a card's buttons share the row even when drawn wide.

## 0.2.16

interface-web-library 0.5.12: a card's actions on one row, open lists never painted over.

## 0.2.15

One copy of each library: interface 0.5.11-development.80.

## 0.2.14

Titled cards and sections say what they are, in plain words (English and Portuguese); interface 0.5.10.

## 0.2.13

interface-web-library 0.5.9: notifications above dialogs.

## 0.2.12

Built with interface-web-library 0.5.8-development.69.

## 0.2.11

A refused vehicle or team shows on the field it is about (a plate another vehicle has on Plate, an identifier another team has on Identifier) and as a notification.

## 0.2.10

The appointment card's dialogs (Cancel Visit, Offer Slots, Set Time) wrap their buttons on a narrow screen instead of overflowing the dialog.

## 0.2.9

Teams, vehicles and absences: Add and Edit keep their form open while the server answers (Save shows its loader); a refused one stays as typed instead of closing and losing it.

## 0.2.8

Uses interface-web-library 0.5.7-development.66 (NumberField sends pasted and filled-in numbers at once; Select never wider than its box), so every library of the platform installs one copy of it.

## 0.2.7

Uses the newest development builds (web-library 0.12.1-development.75, interface-web-library 0.5.5-development.59 and the libraries below them), so the Luis Pires Decor sites install one copy of each.

## 0.2.6

TeamSection, VehicleSection and AbsenceSection take hideTitle, for a page whose section heading already names them.

## 0.2.5

Uses interface-web-library 0.5.4-development.56 (and money-web-library 0.1.4-development.17, file-web-library 0.1.7-development.25 where it uses them), so the platform installs one copy of each.

## 0.2.4

A refusal the application already put in words shows as it is in the schedule's screens (Offer Slots, Set Time), instead of the generic sentence.

## 0.2.3

interface-web-library 0.5.3: one copy.

## 0.2.2

TeamSection's onCreate, onUpdate and onDelete are optional (each action shows only when given); ResourceList puts Add in a row of its own before the list (addable to hide it) and wraps an item's buttons under it on a narrow screen; SlotPicker's times wrap, so it fits 320 px. Moves to interface-web-library 0.5.2-development.50 (Card and EditablePanel wrap their actions on narrow screens; FilterBar wraps), the one interface build every site shares.

## 0.2.1

Pins the platform's shared development builds (time-web-library 0.5.0-development.65), so every platform library gets one copy of each.

## 0.2.0

Database errors are read with database-web-library's `databaseErrorCode` (0.8.0); the library's own `database-error-code` export is gone.

## 0.1.0

Appointments for collections, deliveries and installations at an address, booking teams, people and vehicles; conflicts with other bookings, absences, retired vehicles and working hours (in code, and by triggers at commit); slots offered to the client and the client's choice; free slot suggestions on the company's wall clock (the clock changes included); calendar files (RFC 5545); the operations for agents; and the screens (calendar, appointment card, Set Time, Offer Slots, slot picker, Teams, Vehicles, Absences) in English and Portuguese. Started from the Sharadox library template.
