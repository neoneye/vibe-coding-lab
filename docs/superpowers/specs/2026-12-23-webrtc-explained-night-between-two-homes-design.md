# WebRTC explained: a night between two homes

The page explains how two browsers connect without a server in between, makes a real connection
step by step, and lets the visitor connect two browsers by hand. The night pictures show the same
thing as a place: two homes on either side of dark water, a router the size of a gatehouse before
each, letters of light, a lighthouse for STUN, a rowing boat for signalling.

## One drawing surface, five pictures
A single WebGL 2 canvas moves to whichever picture is most in view; the others keep a still.
1. Top: a story in seven chapters, a drawing only.
2. Section 1: call a stranger, or ask a server and get an answer.
3. Section 2: hole punching with four kinds of routers, a table of all sixteen pairs, five sliders.
4. Section 3: follows the two real connections of the step-through.
5. Section 5: follows the live connection, with a letter for every chat message, parcels for file
   pieces, film frames and rings for media, and the measured time there and back.

Under each picture the page says what is real and what is drawn. Everything read from a connection
goes through `pictureOf`, a plain function of the state of the RTCPeerConnection.

## The router model (shared code, tested)
`Router` keeps a list of doors (UDP mappings) and applies the mapping and filtering rules of RFC 4787.
`Crossing` lets both sides knock until a knock is answered, and answers a knock from an unknown
address where it came from (peer-reflexive in RFC 8445). Result: strict against strict, and strict
against a router that checks the port, fail; the other pairs get through. Times are slowed down.
Left out: port prediction, TCP, IPv6, several routers in a row.

## Rules kept
- The texts of the explainer are untouched, and the plain page (`V`, or `?plain`) has them all.
- The picture listens to the demo through `tell`; the demo does not depend on it.
- Making a code keeps the box with the codes open, so the exchange can be done by hand.
- No camera, microphone or screen before a click; the only server is the STUN server behind the
  tick box. No camera picture is used in the drawing: a film frame shows colour bars.
- Without WebGL 2 or half-float buffers, or when the graphics card is lost, the plain page is shown.

## Drawing
Meshes are built in code (about 100 000 triangles), one shadow map for the moon, up to 14 lamps without
shadows, a half-size mirror pass for the water, bloom, 4x multisampling. The resolution follows the
speed of the machine between 55 and 100 %. With reduced motion the pictures stand still until asked.
