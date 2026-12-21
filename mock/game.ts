export type LocationMock = {
  name:string;
  city:string;
  region:string;
  country:string;
  description:string;
  image:string;
  latitude:number;
  longitude:number;
  clues:[string,string,string,string];
};

export const mockLocations: LocationMock[] = [
  {name:"Wikki Warm Springs",city:"Yankari",region:"Bauchi State",country:"Nigeria",description:"A clear turquoise pool surrounded by green vegetation.",image:"https://media.base44.com/images/public/6b28cdbe984fdd92484006c4/bb42c49971a352b09e025911c655c7f1_generated_image.png",latitude:9.752,longitude:10.5085,clues:["Nigeria","Bauchi State, northeastern Nigeria","Yankari, Bauchi State","A warm spring pool in a wildlife reserve."]},
  {name:"Abuja National Mosque",city:"Abuja",region:"Federal Capital Territory",country:"Nigeria",description:"A large domed mosque with four minetrets.",image:"https://media.base44.com/images/public/6b28cdbe984fdd92484006c4/1614163e08ef697cad13b5f129334523_generated_image.png",latitude:9.0582,longitude:7.4897,clues:["Nigeria","Federal Capital Territory, central Nigeria","Central Abuja","A major domed mosque on Independence Avenue."]},
  {name:"Erin-Ijesha Waterfalls",city:"Erin-Ijesha",region:"Osun State",country:"Nigeria",description:"A tiered waterfall in dense forest.",image:"https://media.base44.com/images/public/6b28cdbe984fdd92484006c4/202850feaf983cd8636346ae7a1448a8_generated_image.png",latitude:7.571,longitude:4.906,clues:["Nigeria","Osun State, southwestern Nigeria","Erin-Ijesha","A tiered waterfall reached through a forested area."]},
  {name:"Olumo Rock",city:"Abeokuta",region:"Ogun State",country:"Nigeria",description:"A granite outcrop above a low-rise city.",image:"https://media.base44.com/images/public/6b28cdbe984fdd92484006c4/0e23e9215fd3c3516a960e7a1447e9d4_generated_image.png",latitude:7.159,longitude:3.345,clues:["Nigeria","Ogun State, southwestern Nigeria","Abeokuta","A granite monolith above an old Yoruba city."]},
  {name:"Zuma Rock",city:"Madalla",region:"Niger State",country:"Nigeria",description:"A single huge rock rising out of open grassland.",image:"https://media.base44.com/images/public/6b28cdbe984fdd92484006c4/d7da65a683a9c3fc76c06e5455871eec_generated_image.png",latitude:9.2088,longitude:7.2359,clues:["Nigeria","Niger State, central Nigeria","Near Madalla, on the Abuja to Kaduna road","A 725 m monolith beside the highway."]},
  {name:"Lekki-Ikoyi Link Bridge",city:"Ikoyi",region:"Lagos State",country:"Nigeria",description:"A cable-stayed bridge over a wide lagoon.",image:"https://media.base44.com/images/public/6b28cdbe984fdd92484006c4/a0c9b2fbaa7bbc6da6830943804deb3d_generated_image.png",latitude:6.451,longitude:3.436,clues:["Nigeria","Lagos State, southwestern Nigeria","Ikoyi and Lekki","A cable-stayed bridge crossing Lagos Lagoon."]},
];

export const leaderboardMock=[
  {name:"Ada O.",rounds:5,score:21480},
  {name:"Tunde A.",rounds:5,score:20115},
  {name:"Chiamaka N.",rounds:5,score:18960},
  {name:"Ibrahim S.",rounds:5,score:17320},
  {name:"Zainab B.",rounds:4,score:16040},
];
