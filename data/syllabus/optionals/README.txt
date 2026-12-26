How to add a new Optional Subject later:
1. Create a file like data/syllabus/optionals/history.json using the same structure as data/syllabus/prelims.json (title, badge, meta, papers: [Paper I, Paper II]).
2. Open data/syllabus/optionals-list.json, find that subject, and change "status": "coming_soon" to "status": "ready".
3. Upload both files to GitHub. No edits to syllabus.html or js/syllabus.js are needed!
