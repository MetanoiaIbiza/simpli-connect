#!/bin/bash
# encode.sh NAME CRF264 CRF_AV1 : Webfassungen mit Ton. Das letzte Bild steht 2,8 s, darüber läuft in der Seite der Übergang.
cd "$(dirname "$0")/film"; n=$1; A="-i ../ton.wav -map 0:v -map 1:a -c:a aac -b:a 160k -movflags +faststart"
C="-colorspace bt709 -color_primaries bt709 -color_trc bt709"; F="tpad=stop_mode=clone:stop_duration=2.8"
ffmpeg -y -loglevel error -i ${n}_roh.mkv $A -vf $F -c:v libx264 -preset slower -crf ${2:-22} -profile:v high -level:v 4.0 -pix_fmt yuv420p -g 60 -aq-mode 3 $C intro-$n.mp4 &
[ -n "$3" ] && ffmpeg -y -loglevel error -i ${n}_roh.mkv $A -vf $F -c:v libsvtav1 -preset 5 -crf $3 -pix_fmt yuv420p10le -g 120 -svtav1-params tune=0:film-grain=6 $C intro-$n.av1.mp4 &
wait; ls -la intro-$n*.mp4
