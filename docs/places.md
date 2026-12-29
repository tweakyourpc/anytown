# Kinds of places

Counted in 63 American places on the map: big cities, county seats, suburbs and small towns, about 25 square kilometers each. OpenStreetMap contributors (ODbL), tiles by OpenFreeMap 20261220_080001_pt.
`src/kinds.js` holds the rules. `node scripts/places-tally.mjs --write` renews this page.

| Kind | Named places | Look | Window | Outdoors, on the street | Indoors, behind the glass | Examples |
|---|---:|---|---|---|---|---|
| Restaurant | 7976 | shop | restaurant | menubox (waiting) |  | Pizza Hut, CAVA, Fogo de Chão |
| Office or agency | 3697 | shop | office |  |  | H&R Block, WeWork, State Farm |
| Fast food | 2954 | shop | fastfood |  |  | Subway, Dunkin', McDonald's |
| Café | 2814 | shop | coffee | cafetable (waiting) |  | Starbucks, Peet's Coffee, Blue Bottle Coffee |
| Bar or pub | 2795 | shop | bar | pubsign (waiting) |  | Margaritas, Beers of the World, The Library |
| Clothing and shoes | 2131 | shop | clothes | shopwindow (waiting), shopdoor (waiting), awning (waiting) |  | Urban Outfitters, Target, Lululemon |
| Church | 1845 | church |  |  |  | First Presbyterian Church, The Church of Jesus Christ of Latter-day Saints, First Baptist Church |
| Hotel or motel | 1664 | hotel |  | hotelcanopy (waiting) |  | Courtyard, Hotel Indigo, Holiday Inn Express |
| Corner store | 1351 | shop | market |  |  | 7-Eleven, Circle K, QuikTrip |
| Gifts and toys | 1107 | shop | shop |  |  | FedEx Office, The UPS Store, Goodwill |
| School | 1100 | school |  |  |  | Bright Horizons, Lincoln Elementary School, KinderCare |
| Beauty and nails | 1072 | shop | salon |  |  | Sephora, European Wax Center, Massage Envy |
| Hairdresser or barber | 1059 | shop | salon | barberpole (waiting) |  | Great Clips, Supercuts, Barber Shop |
| Bank | 1023 | bank | office | atm (waiting) |  | Chase, Bank of America, Wells Fargo |
| Doctor, dentist or clinic | 984 | shop | office |  |  | CityMD, One Medical, Planned Parenthood |
| Government office | 892 | bureau |  |  |  | Social Security Administration, Federal Building, British Consulate |
| Bakery or sweets | 784 | shop | cakes |  |  | Coors Field Ice Cream, Kilwins, Van Leeuwen Ice Cream |
| Grocery or market | 756 | shop | market | fruitcrate (waiting), awning (waiting) |  | Whole Foods Market, Trader Joe's, Publix |
| Gallery | 753 | shop | gallery |  |  | SLEEPCENTER, Essex Flowers Gallery, FIERMAN |
| Museum | 720 | museum |  |  |  | Museum of Illusions, Sarasota Art Museum, South Street Seaport Museum |
| Theater or cinema | 629 | theatre |  | marquee (waiting) |  | Orpheum Theatre, Alamo Drafthouse Cinema, State Theatre |
| Car repair and parts | 614 | garage |  |  |  | AutoZone, Advance Auto Parts, Firestone |
| Community or senior center | 462 | community |  |  |  | YMCA, Alfred E. Smith Recreation Center, Murry Bergtraum Educational Campus Athletic Field |
| Jewelry and watches | 447 | shop | jewelry |  |  | Pandora, Tiffany & Company, Gorjana |
| Gas station | 447 | shop | market |  |  | Shell, Chevron, Circle K |
| Pharmacy | 444 | shop | drugstore |  |  | CVS Pharmacy, Walgreens, Duane Reade |
| Sports and bicycles | 414 | shop | sports |  |  | CorePower Yoga, Adidas, REI |
| Furniture and home | 404 | shop | furniture |  |  | west elm, Rent-A-Center, Mattress Firm |
| Liquor or wine | 393 | shop | bottles |  |  | Idaho State Liquor Store, Virginia ABC, Fine Wine & Good Spirits |
| Books and music | 393 | shop | books |  |  | Barnes & Noble, Christian Science Reading Room, Kinokuniya |
| Laundry or dry cleaner | 352 | shop | laundry |  |  | Dependable Cleaners, Bridgestone Dry Cleaners & Laundry, Coleman Cleaners |
| Phones and electronics | 338 | shop | phones |  |  | AT&T, T-Mobile, Verizon |
| Library | 275 | library |  | bookdrop (waiting) |  | Central Library, Brooklyn Public Library, Chatham Square Library |
| College or university | 275 | college |  |  |  | Academy of Art University, Georgia State University, University Heights College Suites |
| Railway station | 251 | station |  |  |  | Union Station, Downtown Transit Center, Denver Avenue Station |
| Tattoo studio | 232 | shop | bar |  |  | New Moon Studio, Black & Blue Tattoo, Cleopatra Ink |
| Car dealer or rental | 230 | shop | phones |  |  | Rivian, Bentley Gold Coast, Land Rover |
| Hardware and garden | 225 | shop | shop |  |  | Sherwin-Williams, Ace Hardware, The Home Depot |
| Pets and vets | 212 | shop | shop |  |  | Bond Vet, PetSmart, Banfield Pet Hospital |
| Courthouse | 207 | courthouse |  | column (waiting), pediment (waiting) |  | Thurgood Marshall United States Courthouse, Daniel Patrick Moynihan United States Courthouse, Atlanta Municipal Court |
| Glasses | 204 | shop | phones |  |  | Warby Parker, Sunglass Hut, LensCrafters |
| Police or sheriff | 186 | police |  | bluelamp (waiting) |  | Harris County Sheriff's Office, Miami - Dade County Police Department, 1 Police Plaza |
| Fire station | 184 | fire |  | baydoor (waiting) |  | Fire Station 1, FDNY Engine 205/Ladder 118, Fire Station 6 |
| Post office | 159 | post |  | mailbox (waiting) |  | United States Post Office, USPS, United States Postal Service |
| Synagogue, mosque or temple | 153 | worship |  |  |  | Sung Tak Buddhist Temple, Chung Te Buddhist Association, World Buddhist Center |
| Florist | 142 | shop | flowers | flowerbucket (waiting) |  | Victoria's Flower Shop, City Scents, Bouquets |
| Hospital | 97 | hospital |  |  |  | Columbia Memorial Hospital, NewYork-Presbyterian Lower Manhattan Hospital, Brooklyn Hospital Center |
| City or town hall | 71 | cityhall |  | clocktower (waiting) |  | David N. Dinkins Manhattan Municipal Building, Fulton County Government Center, City Hall |
| Jail or prison | 44 | jail |  |  |  | Metropolitan Correctional Center, Brooklyn House Residential Reentry Center, Harris County Correctional Center |
| Capitol | 1 | courthouse |  |  |  | Massachusetts State House Post Office |

Not classified, so drawn from the building survey instead: dormitory 300, attraction 273, stadium 92, mall 81, office 76, escape_game 33, wholesale 28, ice_rink 24, hackerspace 23, security 23, moving_company 18, construction_company 18, guide 17, rowing 15, cycling 12, camera 11, billiards 10, nursing_home 10.

## Most common names

| Name | Found | Kind |
|---|---:|---|
| Starbucks | 291 | Café |
| Subway | 146 | Fast food |
| Dunkin' | 132 | Fast food |
| 7-Eleven | 118 | Corner store |
| CVS Pharmacy | 117 | Pharmacy |
| Chase | 107 | Bank |
| Walgreens | 98 | Pharmacy |
| Bank of America | 88 | Bank |
| McDonald's | 78 | Fast food |
| Jimmy John's | 76 | Fast food |
| Chipotle | 73 | Fast food |
| Shell | 73 | Gas station |
| Wells Fargo | 71 | Bank |
| Circle K | 67 | Corner store |
| AT&T | 55 | Phones and electronics |
| FedEx Office | 49 | Gifts and toys |
| Potbelly | 43 | Fast food |
| The UPS Store | 43 | Gifts and toys |
| T-Mobile | 43 | Phones and electronics |
| Chevron | 39 | Gas station |
| Burger King | 38 | Fast food |
| Chick-fil-A | 36 | Fast food |
| Domino's | 35 | Fast food |
| Taco Bell | 34 | Fast food |
| QuikTrip | 34 | Corner store |
| U.S. Bank | 33 | Bank |
| TD Bank | 31 | Bank |
| Verizon | 31 | Phones and electronics |
| PNC Bank | 30 | Bank |
| BP | 29 | Gas station |
| Metro by T-Mobile | 29 | Phones and electronics |
| Sweetgreen | 26 | Fast food |
| Panda Express | 26 | Fast food |
| Citizens Bank | 26 | Bank |
| Whole Foods Market | 26 | Grocery or market |
| Shake Shack | 24 | Fast food |
| Speedway | 24 | Corner store |
| H&R Block | 24 | Office or agency |
| Wendy's | 23 | Fast food |
| Citibank | 23 | Bank |
| United States Post Office | 23 | Post office |
| First Presbyterian Church | 22 | Church |
| Panera Bread | 21 | Fast food |
| Bratwurst | 21 | Fast food |
| Target | 21 | Grocery or market |
| State Farm | 21 | Office or agency |
| Sephora | 21 | Beauty and nails |
| WeWork | 21 | Office or agency |
| Nachos | 20 | Fast food |
| Urban Outfitters | 20 | Clothing and shoes |
| Duane Reade | 19 | Pharmacy |
| Boost Mobile | 19 | Phones and electronics |
| Pizza Hut | 18 | Restaurant |
| Five Guys | 18 | Fast food |
| Popeyes | 18 | Fast food |
| Einstein Bros. Bagels | 18 | Fast food |
| The Church of Jesus Christ of Latter-day Saints | 18 | Church |
| Trader Joe's | 18 | Grocery or market |
| Qdoba | 17 | Fast food |
| Peet's Coffee | 17 | Café |
| Exxon | 17 | Gas station |
| Sherwin-Williams | 17 | Hardware and garden |
| Lululemon | 16 | Clothing and shoes |
| Mobil | 16 | Gas station |
| Bright Horizons | 16 | School |
| Papa John's | 15 | Fast food |
| Blue Bottle Coffee | 15 | Café |
| First Baptist Church | 15 | Church |
| Raising Cane's | 14 | Fast food |
| 76 | 14 | Gas station |
| Texaco | 14 | Gas station |
| Fifth Third Bank | 14 | Bank |
| Warby Parker | 14 | Glasses |
| Sunglass Hut | 14 | Glasses |
| AutoZone | 14 | Car repair and parts |
| Goodwill | 14 | Gifts and toys |
| Jack in the Box | 13 | Fast food |
| Santander | 13 | Bank |
| Truist | 13 | Bank |
| BMO | 13 | Bank |
| KeyBank | 13 | Bank |
| Sunoco | 13 | Gas station |
| Pandora | 13 | Jewelry and watches |
| Coors Field Ice Cream | 13 | Bakery or sweets |
| Ross | 13 | Clothing and shoes |
| Auntie Anne's | 12 | Fast food |
| Fan Fare | 12 | Fast food |
| Grille Works | 12 | Fast food |
| Joe & The Juice | 12 | Café |
| Gong Cha | 12 | Café |
| Corner Bakery | 12 | Café |
| Anthropologie | 12 | Clothing and shoes |
| Food Mart | 12 | Corner store |
| Boston Consulting Group | 12 | Office or agency |
| Citgo | 12 | Gas station |
| Van Leeuwen Ice Cream | 12 | Bakery or sweets |
| Kilwins | 12 | Bakery or sweets |
| YMCA | 12 | Community or senior center |
| Advance Auto Parts | 12 | Car repair and parts |
| CorePower Yoga | 12 | Sports and bicycles |
| CAVA | 11 | Restaurant |
| Wingstop | 11 | Fast food |
| Smoothie King | 11 | Fast food |
| KFC | 11 | Fast food |
| Arby's | 11 | Fast food |
| Kung Fu Tea | 11 | Café |
| Victoria's Secret | 11 | Clothing and shoes |
| Courtyard | 11 | Hotel or motel |
| McKinsey & Company | 11 | Office or agency |
| Morgan & Morgan | 11 | Office or agency |
| Publix | 11 | Grocery or market |
| Ben & Jerry's | 11 | Bakery or sweets |
| Cricket Wireless | 11 | Phones and electronics |
| Ace Hardware | 11 | Hardware and garden |
| Fogo de Chão | 10 | Restaurant |
| Ruth's Chris Steak House | 10 | Restaurant |
| Jersey Mike's Subs | 10 | Fast food |
| Little Caesars | 10 | Fast food |
| La Colombe Coffee Roasters | 10 | Café |
| Blank Street Coffee | 10 | Café |
| First United Methodist Church | 10 | Church |
| Great Clips | 10 | Hairdresser or barber |
| Firestone | 10 | Car repair and parts |
| Marathon | 10 | Gas station |
| CityMD | 10 | Doctor, dentist or clinic |
| Safeway | 10 | Grocery or market |
| NAPA Auto Parts | 10 | Car repair and parts |
| Dig | 9 | Fast food |
| Sonic | 9 | Fast food |
| Carl's Jr. | 9 | Fast food |
| Grilled Chicken Sandwich | 9 | Fast food |
| Free People | 9 | Clothing and shoes |
| Nordstrom Rack | 9 | Clothing and shoes |
| Uniqlo | 9 | Clothing and shoes |
| Banana Republic | 9 | Clothing and shoes |
| Hotel Indigo | 9 | Hotel or motel |
| Holiday Inn Express | 9 | Hotel or motel |
| BP Shop | 9 | Corner store |
| Supercuts | 9 | Hairdresser or barber |
| European Wax Center | 9 | Beauty and nails |
| HKM Employment Attorneys LLP | 9 | Office or agency |
| Rite Aid | 9 | Pharmacy |
| Allstate | 9 | Office or agency |
| Farmers Insurance | 9 | Office or agency |
| Paper Source | 9 | Gifts and toys |
| The Salvation Army | 9 | Gifts and toys |
| Gyu-Kaku | 8 | Restaurant |
| Naf Naf Grill | 8 | Restaurant |
| Noodles & Company | 8 | Restaurant |
| Waffle House | 8 | Restaurant |
| Juice Press | 8 | Fast food |
| Pret A Manger | 8 | Fast food |
| Just Salad | 8 | Fast food |
| Caffè Nero | 8 | Café |
| Margaritas | 8 | Bar or pub |
| Nike | 8 | Clothing and shoes |
| Zara | 8 | Clothing and shoes |
| H&M | 8 | Clothing and shoes |
| First Citizens Bank | 8 | Bank |
| Orpheum Theatre | 8 | Theater or cinema |
| Conoco | 8 | Gas station |
| Phillips 66 | 8 | Gas station |
| One Medical | 8 | Doctor, dentist or clinic |
| Baskin-Robbins | 8 | Bakery or sweets |
| Christian Science Reading Room | 8 | Library |
| Massage Envy | 8 | Beauty and nails |
| Aveda | 8 | Beauty and nails |
| TJ Maxx | 8 | Clothing and shoes |
| Charles Schwab | 8 | Office or agency |
| Edward Jones | 8 | Office or agency |
| Apple Store | 8 | Phones and electronics |
| The Capital Grille | 7 | Restaurant |
| Giordano's Pizzeria | 7 | Restaurant |
| Philz Coffee | 7 | Café |
| First Church of Christ Scientist | 7 | Church |
| Mount Zion Baptist Church | 7 | Church |
| Westminster Presbyterian Church | 7 | Church |
| Men's Wearhouse | 7 | Clothing and shoes |
| Residence Inn | 7 | Hotel or motel |
| Capital One | 7 | Bank |
| WaFd Bank | 7 | Bank |
| Regions Bank | 7 | Bank |
| Broadview Federal Credit Union | 7 | Bank |
| Deloitte | 7 | Office or agency |
| Caliber Collision | 7 | Car repair and parts |
| Edible Arrangements | 7 | Gifts and toys |
| Valero | 7 | Gas station |
| Kroger | 7 | Gas station |
| Key Food | 7 | Grocery or market |
| west elm | 7 | Furniture and home |
| Barnes & Noble | 7 | Books and music |
| Academy of Art University | 7 | College or university |
| bluemercury | 7 | Beauty and nails |
| Aesop | 7 | Beauty and nails |
| Bath & Body Works | 7 | Beauty and nails |
| Burlington | 7 | Clothing and shoes |
| Jackson Hewitt | 7 | Office or agency |
| KPMG | 7 | Office or agency |
| Tumi | 7 | Clothing and shoes |
| Luke's Lobster | 6 | Restaurant |
| IHOP | 6 | Restaurant |
| The Cheesecake Factory | 6 | Restaurant |
| P.F. Chang's | 6 | Restaurant |
| Buffalo Wild Wings | 6 | Restaurant |
| Le Pain Quotidien | 6 | Café |
| Bluestone Lane | 6 | Café |
| Stan's Donuts & Coffee | 6 | Café |
| Caribou Coffee | 6 | Café |
| Calvary Baptist Church | 6 | Church |
| Hugo Boss | 6 | Clothing and shoes |
| Indochino | 6 | Clothing and shoes |
| Marine Layer | 6 | Clothing and shoes |
| American Eagle Outfitters | 6 | Clothing and shoes |
| The North Face | 6 | Clothing and shoes |
| J.Crew | 6 | Clothing and shoes |
| Athleta | 6 | Clothing and shoes |
| Madewell | 6 | Clothing and shoes |
| Hilton Garden Inn | 6 | Hotel or motel |
| Home2 Suites | 6 | Hotel or motel |
| Holiday Inn Express & Suites | 6 | Hotel or motel |
