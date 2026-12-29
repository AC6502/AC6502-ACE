; The Kernal's sector-read loop, run from $0D00+K for K = 0 to 7: does where the code sits change what it reads?
; Run by align.mjs, at $0A00. K at $0B00, sectors to read at $0B01. The last byte fetched before the read of $8C00
; is at $0D02+K. For each K: bytes that differ from the reference at $1400, counted by value in the page at $0C00.
.setcpu "65C02"
.org $0A00
K = $0B00
N = $0B01
BAD = $0B02                     ; 3 bytes
REF = $0B05                     ; 1 = this read becomes the reference
FAIL = $0B06
        stz BAD
        stz BAD+1
        stz BAD+2
        stz FAIL
        ldx #0
clr:    stz $0C00,x
        inx
        bne clr
        ldx K
        stx call+1
        ldy #0
cp:     lda loop,y
        sta $0D00,x
        inx
        iny
        cpy #loopend-loop
        bne cp
sector: jsr $A072               ; StWaitReady
        bcs fail
        lda #1
        sta $8C02               ; sector count
        lda #$35
        sta $8C03               ; LBA $002835: DISK 5, a data sector
        lda #$28
        sta $8C04
        stz $8C05
        lda #$E0
        sta $8C06
        lda #$20
        sta $8C07               ; READ
drq:    lda $8C07
        bmi drq
        and #$09
        cmp #$08
        bne fail
        stz $24
        lda #$10
        ldx REF
        beq dest
        lda #$14
dest:   sta $25
        ldy #0
        ldx #2
call:   jsr $0D00
        lda REF
        bne next
        ldx #0
cmp1:   lda $1000,x
        cmp $1400,x
        beq ok1
        jsr miss
ok1:    lda $1100,x
        cmp $1500,x
        beq ok2
        jsr miss
ok2:    inx
        bne cmp1
next:   dec N
        bne sector
        rts
fail:   inc FAIL
        rts
miss:   tay
        lda $0C00,y
        inc a
        beq sat
        sta $0C00,y
sat:    inc BAD
        bne msd
        inc BAD+1
        bne msd
        inc BAD+2
msd:    rts
loop:   lda $8C00
        sta ($24),y
        iny
        bne loop
        inc $25
        dex
        bne loop
        rts
loopend:
