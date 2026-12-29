; Is a byte read from the ACE SD Adapter right? Run by stcheck.mjs, at $0A00.
; PASSES passes of: (a) 256 values written to the LBA 0 register and read back;
; (b) one sector of zeros read with the Kernal, and every byte that isn't 0 counted.
.setcpu "65C02"
.org $0A00
PASSES = $0B10
R = $0B00                       ; +0 register errors (3), +3 their bits, +4 data errors (3), +7 their bits,
                                ; +8 sectors with an error (2), +10 reads refused
        ldx #11
        lda #0
clr:    sta R,x
        dex
        bpl clr
pass:   ldy #0
reg:    sty $8C03
        tya
        eor $8C03
        beq regok
        ora R+3
        sta R+3
        inc R
        bne regok
        inc R+1
        bne regok
        inc R+2
regok:  iny
        bne reg
        lda #$00                ; LBA $002800: DISK 5's directory, just formatted
        sta $26
        lda #$28
        sta $27
        stz $28
        stz $29
        stz $24
        lda #$10
        sta $25                 ; to $1000
        jsr $A06C               ; StReadSector
        bcc read
        inc R+10
        bra next
read:   stz bad
        ldx #0
data:   lda $1000,x
        jsr tally
        lda $1100,x
        jsr tally
        inx
        bne data
        lda bad
        beq next
        inc R+8
        bne next
        inc R+9
next:   lda PASSES
        bne lo
        dec PASSES+1
lo:     dec PASSES
        lda PASSES
        ora PASSES+1
        bne pass
        rts
tally:  beq done
        ora R+7
        sta R+7
        inc bad
        inc R+4
        bne done
        inc R+5
        bne done
        inc R+6
done:   rts
bad:    .byte 0
