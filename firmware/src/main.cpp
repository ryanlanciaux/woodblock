#include <Arduino.h>
#include <Preferences.h>
#include <heltec-eink-modules.h>

#ifdef PAPER_NEW
E0213A367 panel;
#define DRIVER "E0213A367"
#else
LCMEN2R13EFC1 panel;
#define DRIVER "LCMEN2R13EFC1"
#endif
Preferences memory;
constexpr int W=250, H=122, stride=(W+7)/8;
uint8_t frame[stride*H];
uint32_t lastBeacon;
void setup(){
  Serial.setRxBufferSize(8192);
  Serial.begin(115200);
  Serial.setTimeout(1000);
  memory.begin("press",false);
  Platform::VExtOn(); delay(80); pinMode(7,INPUT); Platform::toggleResetPin(); delay(150);
  panel.setRotation(1);
}
void loop(){
  if(!Serial.available()){
    if(millis()-lastBeacon>700){
      Serial.printf("IDLE %d\n",digitalRead(7));
      Serial.printf("PRESS/1 %d %d MSB1 " DRIVER " %s\n",panel.width(),panel.height(),memory.getString("crc","-").c_str());
      lastBeacon=millis();
    }
    delay(5);
    return;
  }
  char header[80]={};
  Serial.readBytesUntil('\n',header,sizeof(header)-1);
  unsigned long crc;
  if(panel.width()!=W || panel.height()!=H ||
     sscanf(header,"PRINT 250 122 3904 %8lx",&crc)!=1){
    Serial.println("ERR HEADER"); return;
  }
  size_t n=0;
  auto start=millis();
  while(n<sizeof(frame) && millis()-start<3500){
    if(Serial.available()) frame[n++]=Serial.read();
    else delay(1);
  }
  if(n!=sizeof(frame)){Serial.println("ERR SHORT");return;}
  uint32_t sum=~0U;
  for(auto b:frame){
    sum^=b;
    for(int i=0;i<8;i++) sum=(sum>>1)^((sum&1)?0xedb88320U:0);
  }
  if(~sum!=crc){Serial.println("ERR CRC");return;}
  char tag[9];
  snprintf(tag,sizeof tag,"%08lx",crc);
  if(memory.getString("crc","-")!=tag){
    memory.remove("crc");
    panel.clearMemory();
    for(int y=0;y<H;y++) for(int x=0;x<W;x++)
      panel.drawPixel(x,y,(frame[y*stride+x/8]&(128>>(x%8)))?BLACK:WHITE);
    auto began=millis();
    panel.update();
    if(millis()-began<500){Serial.println("ERR BUSY");return;}
    memory.putString("crc",tag);
  }
  Serial.printf("OK %s\n",tag);
}
