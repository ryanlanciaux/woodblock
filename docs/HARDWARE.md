# Wireless Paper commissioning

The intended target is a Heltec Wireless Paper ESP32-S3 with the E0213A367 controller. The factory firmware identifies the board family. The USB bridge identifies only a serial interface. The chip revision does not identify the PCB. [Heltec’s revision history](https://github.com/HelTecAutomation/HeltecDocs/blob/master/doc/node/esp32/source/wireless_paper/hardware_update_log.md) describes an intermediate replacement panel and a subsequent board revision. See the [driver matrix](https://github.com/todd-herbert/heltec-eink-modules/blob/main/docs/README.md#wireless-paper) and [factory example](https://github.com/HelTecAutomation/Heltec_ESP32/tree/master/examples/Factory_Test/Wireless_Paper_E0213A367_FactoryTest).

On this installation the LCMEN2R13EFC1 driver for V1.1 stalled in refresh. The powered, reset panel idled low on BUSY. The E0213A367 driver for V1.1.1 and V1.2 refreshed successfully. The diagnostic and subsequent real artwork were seen on the display. The board cannot report its silkscreen revision. Use the board label for that distinction. The panel driver exposes 122 × 250 drawable pixels, rotated one quarter turn to landscape. The library manages controller RAM padding independently of the wire format.

## Flash only when required

Use a data cable and confirm the intended serial port and user access (uucp on Arch). Close other monitors. Back up any existing firmware first. Disconnect unrelated USB serial devices. Flash bypasses the studio handshake because a fresh board cannot speak the protocol.

```sh
~/.local/share/smallpress-pio/bin/pio run -d firmware
smallpress device flash newer
smallpress device info
smallpress device test
smallpress device sync
```

The alternate target `smallpress device flash paper` is for original V1.1 panels with the opposite BUSY polarity. Avoid it on the commissioned unit. A stalled driver may need a reset or a corrected flash. PlatformIO uses the Heltec WiFi LoRa 32 V3 board definition with WIRELESS_PAPER as prescribed by the display library. Wi-Fi and LoRa are unused.

## Wire format

115200 baud, 8N1. The host opens a unique CP210x 10c4:ea60 or the configured port, deasserts DTR/RTS and waits for a matching beacon before writing artwork. Opening serial can reset a board. Version one sends ASCII lines like these.

```
PRESS/1 250 122 MSB1 E0213A367 -
PRINT 250 122 3904 01234567
OK 01234567
```

The last beacon field is the previous CRC or a dash. The second line is host to device with LF followed immediately by 3904 raw bytes. Substitute the actual eight-digit hexadecimal IEEE CRC-32. Rows run top to bottom, 32 bytes per row. Bit 7 at byte zero is black when set and corresponds to the leftmost pixel. Six low padding bits at the end of each row are zero. The native proof is made from the same threshold decisions. Test shows a square at top left, ring at top right, arrow up, stripe groups and edge ticks. The active width is 250, independent of the packaging.

The firmware checks header, length and CRC before touching the panel. It times out a partial body after 3.5 seconds. The normal full waveform blocks on BUSY. On return the firmware records the checksum in NVS and sends OK. A matching beacon avoids a second refresh. An acknowledgment is controller feedback, not optical readback. A hung BUSY pin can still require a physical reset. The host retries once and checks again on the reconnect timer. A different display can implement the exchange boundary in src/device.ts. A different resolution also requires matching SDK, packing, schema and diagnostic changes.
