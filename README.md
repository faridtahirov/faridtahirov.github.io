# Farid Tahirov: personal website

My personal website, made as the individual project (Project 4) of SITE 1101, Principles of Information Systems, at ADA University, fall 2026.

**Live site:** https://faridtahirov.github.io

## Pages

| Page | File | What's on it |
| --- | --- | --- |
| Home | `index.html` | Photo, a short intro, highlights of my achievements, this semester's projects |
| About | `about.html` | Education, qualifications, research, certificates, skills, activities |
| Projects | `projects.html` | My two research papers, then Project 1, Project 2 (Hour of Code), Project 3 (Robotics) and Project 4 (this site) |
| Résumé game | `resume-game.html` | A small game: drive a line-following robot over markers to unlock my résumé |

Every page has the same navigation bar and footer, with a link to this repository.

## The résumé game

The game is based on Project 3, where our team programmed a LEGO EV3 robot to follow black tape.

- The tape is a closed curve (Catmull-Rom spline) through 13 points.
- The robot's color sensor is simulated: it returns a "reflected light" value from 6 (all tape) to 62 (all floor), like the real EV3 sensor does.
- You drive with the arrow keys or WASD (on phones, with the buttons under the floor).
- **Autopilot** follows the left edge of the tape with a PID controller, the same way our MakeCode program (v6) did:

```js
error = light - middle                 // middle = halfway between tape and floor
turn  = KP * error + KI * sum + KD * change
left wheel = speed + turn, right wheel = speed - turn
```

- Driving over a yellow marker unlocks the matching entry of the résumé. After the last one the EV3 screen shows `FINISH`, the status light turns red and the brick plays a 784 Hz tone, exactly like our real robot at the end of its program. The best time is saved in the browser.
- If JavaScript is off, the whole résumé is still shown as a normal list.

## Folder structure

```
.
├── index.html            Home
├── about.html            About
├── projects.html         Projects
├── resume-game.html      Résumé game
├── README.md
└── assets/
    ├── css/
    │   ├── tokens.css    all colors, font sizes and spacing in one place
    │   ├── base.css      fonts, reset, text, links, buttons
    │   ├── layout.css    header, navigation, footer, tape rail
    │   ├── home.css      one file per page
    │   ├── about.css
    │   ├── projects.css
    │   └── game.css
    ├── js/
    │   ├── config.js     GitHub username and other personal links
    │   ├── site.js       writes the shared header and footer into every page
    │   ├── home-hero.js  the robot that drives across the home page
    │   └── game/
    │       ├── track.js  the tape and the simulated color sensor
    │       ├── robot.js  robot movement and the autopilot
    │       └── game.js   input, game loop, drawing, résumé list
    ├── fonts/            Archivo and VT323 (+ their licenses)
    └── img/
        ├── profile/
        └── projects/
```

There are no frameworks and no build step: plain HTML, CSS and JavaScript.

## Run it locally

Open `index.html` in a browser, or use the Live Server extension in VS Code. Everything works from a local folder too, because the scripts are plain (non-module) JavaScript.

To change the GitHub link or add LinkedIn, edit `assets/js/config.js`. Every page picks the change up.

## Design

The look comes from the robotics lab where our EV3 ran: gray floor tiles, black electrical tape and yellow marker tape. Yellow is used only for things you can click or scan, and red only for the robot's sensor light. All values live in `assets/css/tokens.css`.

Fonts: [Archivo](https://github.com/Omnibus-Type/Archivo) (one variable font; headings use its wide width) and [VT323](https://fonts.google.com/specimen/VT323) for the EV3 screen. Both are under the SIL Open Font License, see `assets/fonts/`.

## How it was made

I built this site with an AI coding assistant (Claude by Anthropic), which is how SITE 1101 asks us to do it. The full chat is submitted together with the project. The commits in this repository show the steps one by one.

Hosted on GitHub Pages.
