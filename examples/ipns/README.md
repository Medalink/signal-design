# IPNS website

The site builds independently of the Signal catalog. From the repository root, run `pnpm exec vite examples/ipns` for development or `pnpm exec vite build examples/ipns` to produce the static site. Publish the contents of `examples/ipns/dist/` together on an HTTPS host. Paths are relative so it can also live in a subdirectory.

The inquiry form prepares a draft in the visitor’s email app. The visitor sends it. The site stores no submissions. Change the recipient in the email link in `index.html` to update both the visible address and the form.

## Business information

- The team section and the service list (wireless and RF, network design, hardware deployment, operations and support, monitoring, custom software) come from the team’s own description of who does what.
- IPNS, LLC lists its [services](http://ipnsi.com/services.html), [equipment](http://ipnsi.com/products.html), [history and K–12 focus](http://ipnsi.com/aboutus.html), and [contact address](http://ipnsi.com/contactus.html).
- The [USAC service provider data](https://opendata.usac.org/d/idgd-8bpd) lists IPNS, LLC under SPIN 143027205 in Arnold, Missouri.

## Examples

Each service section shows one worked example built from Signal parts (`scenes.js`): a coverage plan and `sd-heatgrid` for wireless, `sd-machine` and `sd-checklist` for network design, `sd-schedule` and `sd-hosts` for hardware, `sd-flow` over `sd-rain` for operations, a live `sd-chart` and `sd-hosts` for monitoring, and `sd-device` frames around a working port finder for custom software. The K–12 section adds an `sd-timeline` of an E-Rate year.

Every example is fictional and says so on the page. Device names, counts, readings and lab results are made up to be plausible; none describes an IPNS client. The monitoring chart is simulated in the browser and the port finder searches eight rows held in `scenes.js`. Replace an example with a real project only with that client's permission.

The E-Rate timeline follows the program's order of steps (Form 470, a bidding period of at least 28 days, Form 471, funding commitment, installation, invoicing). Its months are an example; USAC sets each year's filing window.

## Images and fonts

- `st-louis.webp` adapts [St Louis night expblend](https://commons.wikimedia.org/wiki/File:St_Louis_night_expblend.jpg) by Daniel Schwen. The crop, color grading, sky extension, and network artwork are distributed with the photograph under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Keep the attribution and license link with the image.
- The Arch and skyline in the header (`mesh.js`), the drawings on the service and team cards (`live.js`) and the coverage plan (`coverage.js`) are drawn in the browser at the screen's own pixel density, up to four device pixels per CSS pixel. They stop moving for visitors who ask for reduced motion.
- `campus.webp` is an original 3D render. It illustrates school work and does not depict a client installation.
- The manufacturer marks identify equipment IPNS works with. Sources are [Cisco](https://commons.wikimedia.org/wiki/File:Cisco_logo_blue_2016.svg), [HP](https://commons.wikimedia.org/wiki/File:HP_logo_2025.svg), and [Extreme Networks](https://commons.wikimedia.org/wiki/File:Extreme_Networks_logo_-_new.png).
- The build includes the SIL Open Font License notices for Geist Sans and Source Code Pro.
