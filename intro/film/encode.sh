#!/bin/bash
# encode.sh NAME CRF264 CRF_AV1 : Webfassungen mit Ton
cd "$(dirname "$0")/film"; n=$1; A="-i ../ton.wav -map 0:v -map 1:a -c:a aac -b:a 128k -movflags +faststart -shortest"
C="-colorspace bt709 -color_primaries bt709 -color_trc bt709"
ffmpeg -y -loglevel error -i ${n}_roh.mkv $A -c:v libx264 -preset slow -crf ${2:-22} -profile:v high -pix_fmt yuv420p -g 60 -aq-mode 3 $C intro-$n.mp4 &
[ -n "$3" ] && ffmpeg -y -loglevel error -i ${n}_roh.mkv $A -c:v libsvtav1 -preset 5 -crf $3 -pix_fmt yuv420p10le -g 120 -svtav1-params tune=0:film-grain=6 $C intro-$n.av1.mp4 &
wait; ls -la intro-$n*.mp4
