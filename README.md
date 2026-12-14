# Pink Bunny receipt page

Design only: an 80 mm receipt in Khmer (Battambang, SIL OFL 1.1, see OFL.txt).
Sale data arrives in the link after `#d=`, which the browser never sends to a
server. Nothing is stored here, and no sale data is ever committed here.

`pay.html` is the "PAID" pop-up for Zoho Books: it shows the shop's own Sathapana
KHQR with the exact amount of one sale inside, in riel or in dollars: the cashier asks
the customer (a one-time QR, 15 minutes).
The link carries only `#a=<riel>&n=<sale number>`, after `#`, so it also stays
in the browser. `khqr.js` builds the QR text; `qrcode.min.js` (qrcode-generator
1.4.4, MIT, Kazuhiko Arase) draws it.
