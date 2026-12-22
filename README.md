# תחנה 06 · מעבדת Python

שמונת השלבים חושפים פלטים, בודקים תנאים ומתקנים באג העתקה. מציגים את קוד המעבר למדריכה אחרי המסך האחרון; זו התחנה האחרונה במערך הזה.

- `data/questions.json`: מקור השאלות. לכל שאלה שני רמזים מדורגים והסבר.
- `js/runner.js`: בודק תשובות ושומר התקדמות תחת `nitzanim_v1_station06_progress`.
- `js/gatekeeper.js`: לוגו בלחיצה של 1.5 שניות, או החזקת Enter/רווח, פותח תפריט למדריכה. `STAFF_PIN` הוא `2912` וקוד המעבר הוא `NIZ-6P8`. אלה קודי משחק גלויים בקוד, לא אימות ולא הגנה על מידע.
- `index.html`: האתר כולל עותק זהה של הנתונים, שני הסקריפטים והגופנים (Heebo ו־JetBrains Mono, רישיון SIL OFL מוטמע בקובץ). הוא פועל ללא CDN; אם השאלות לא מגיעות מהרשת, כל שמונת השלבים זמינים מהעותק שבדף. כדי לשחק בלי רשת מהפתיחה, אפשר לשמור מראש את `index.html` ולפתוח בדפדפן; שמירת התקדמות מקובץ תלויה בדפדפן.
- פתחו את `python -m http.server 8080` מתיקיית הריפו לבדיקה מקומית. בעת שינוי נתונים או JS עדכנו גם את הבלוקים המוטמעים עם מזהי `offline-questions`, `runner-bundle` ו־`gatekeeper-bundle`. תהליך הפריסה דוחה עותקים שאינם תואמים.
- בפריסה הראשונה בוחרים ב־Settings → Pages → Source: GitHub Actions, ומפעילים את Deploy Station 06 אם לא התחיל אוטומטית.

השראה: [Python Tutor](https://pythontutor.com/) למעקב אחרי שמות ורשימות; [Advent of Code Day 1](https://adventofcode.com/2024/day/1) לסיפור חיישנים ולוגים; [Real Python Quizzes](https://realpython.com/quizzes/) למשוב מסביר; [Catppuccin Mocha](https://catppuccin.com/palette/) לפלטה הכהה.
