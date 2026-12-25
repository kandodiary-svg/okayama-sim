"""集めた CC0 の 3D モデル 189 点から、街に置く「物」を切り出す表。
   1 行 = 素材の名前 | 組（A 道・店・公園など / B 建物・駅・木） | 物の名前=部品の選び方[@指定,指定] ; …
   指定: w 壁に付く物（奥 z=0・高さは素材のまま） / k 原点は素材のまま / sN 絵の大きさ N px / tN 近く用の三角形の上限 / lN 遠く用の三角形の数 / G 透けるガラスのまま / yN 高さを N ずらす"""
SPEC = r'''
building-hvac-service-kit|A|vtr=VT_RoofVent;rc=RC_;sc=SC_;du=DU_
building-balcony-stair-kit|C|bst=STU@t2500
building-rooftop-water-tank-kit|A|wta=WTA_;wtb=WTB_;rph=PH_;fnm=FNM_;lrd=LR_
building-signage-frame-kit|A|saw=AW_@w,y1.95;slb=LB_@w,y2.6;slf=LF_@w,y1.0;mba=MBA_;mbs=MBS_;spv=PS_@w,y2.6;svf=VF_@w,y3
building-window-door-kit|A|wgr=GRL_@w;wtr=TRH_@w;wsv=SVD_@w;wsh=RSC_@w,t700;wap=APD_@w;wsc=SWC_@w;wcw=CWH_@w;wsa=SWA_@w;wsb=SWB_@w;wsd=SWD_@w;wcv=CWV_@w;wed=EDS_@w;wro=RSO_@w;wsl=SHD_@w;wtp=TRP_@w;wts=TRS_@w
cyber-alley-clutter-kit|A|cbi=BIN_;ccn=CNT_;cdr=DRM_;cpa=PAL_;cre=REL_;cst=STL_;cto=TOT_
cyber-cable-junction-kit|A|jcb=CB_;jct=CT_;jmr=MR_@t1500;jsp=SP_@t1500
cyber-collapsible-gate-kit|A|gac=AC_@t2500;gic=IC_@t1200;gif=IF_@t1200;gsw=SW_@t1000
cyber-fire-escape-stair-kit|C|fcw=CW_;fld=LD_;flp=LP_;fst=ST_;fsw=SW_
cyber-floodlight-kit|A|flr=FLR_@t900;ftr=TRI_@t1500;ftw=TWR_@t4000
cyber-generator-kit|A|giv=INV_@t700;gof=OFG_@t1800;gtd=TDG_@t3500
cyber-rooftop-equipment-kit|A|rat=AT_;rct=CT_;rcy=CY_;rds=DS_;rld=LD_;rrf=RF_;rsq=SQ_
cyber-street-fixture-kit|A|lbo=BO_;lca=CA_;lcp=CP_;lda=DA_;llc=LC_;lsa=SA_;lsg=SG_
cyber-street-food-stall-kit|A|ygr=GR_|cyber|;ykb=KB_;ynd=(?!NR)ND_;ynr=NR_;ypt=PT_;yst=ST_
cyber-utility-pole-kit|A|ucp=CP_@t1500;usq=SQ_@t1500
cyber-wall-pipe-duct-kit|A|pdb=DB_@w;pds=DS_@w;peo=EO_@w;ppe=PE_@w;pps=PS_@w;ppt=PT_@w;ppv=PV_@w;pvh=VH_@w
house-shitamachi-rowhouse-kit|B|hrw=(?!P1|P2|S1|S2|S2B|RPT_(P|S)\d).*@t5500,l700
house-suburban-a-kit|B|hsa=House@t4000,l500
house-tokyo-box-b-kit|B|hbx=(BoxB|BoxH)@t3500,l500
house-tokyo-low-rise-apartment-kit|B|hap=(?!M1|M2|PM|PU|U1|U2|RPT_(P|M|U)).*@t5000,l700
house-tokyo-narrow-c-kit|B|hnc=(HSC|HSH)@t4000,l500
japan-bicycle-parking-rack-kit|-|
japan-pedestrian-signal-kit|-|
japan-road-sign-kit|-|
japan-town-utility-pole-kit-astra-v001|-|
kabukicho-night-facade-kit|B|bkb=.*@t5000,l600
nature-bamboo-kit|C|nb1=BCL_;nb2=BCN_;nb3=BCT_;nb4=BGR_
nature-boulder-rounded-kit|A|rk1=RK_LayeredSlab;rk2=RK_MountainBlock;rk3=RK_MountainLeaning;rk4=RK_MountainSplit;rk5=RK_MountainTalus;rk6=RK_RiverCobbles;rk7=RK_RiverEgg;rk8=RK_RiverFlat;rk9=RK_RiverOval;rka=RK_LayeredLedge;rkb=RK_Volcanic
nature-fern-kit|A|fe1=FernBracken;fe2=FernLady
nature-flower-kit|A|fl1=FlowerConeflower@s1024;fl2=FlowerDaisy@s1024;fl3=FlowerLavender@s1024;fl4=FlowerPoppy@s1024;fl5=FlowerSunflower@s1024;fl6=FlowerTulip@s1024
nature-grass-reed-kit|A|gr1=GrassCattail@s512;gr2=GrassDune@s512;gr3=GrassMiscanthusLeaf@s512;gr4=GrassMiscanthusPlume@s512;gr5=GrassReedClump@s512;gr6=GrassTussock@s512
nature-log-kit|A|lg1=LG_Branched;lg2=LG_Broken;lg3=LG_Debarked;lg4=LG_Felled;lg5=LG_Hollow;lg6=LG_Rotten
nature-palm-kit|C|pa1=PCO_;pa2=PDT_;pa3=PRY_;pa4=PWA_
nature-stump-kit|A|su1=ST_Coppice;su2=ST_Decayed;su3=ST_Fresh;su4=ST_Mossy;su5=ST_RootFlare;su6=ST_Snapped
nature-terrain-grass-detail-kit|A|td1=TD_Dandelion@s512;td2=TD_Dry@s512;td3=TD_Foxtail@s512;td4=TD_Horsetail@s512;td5=TD_Plantain@s512;td6=TD_SeedGrass@s512;td7=TD_Turf@s512;td8=TD_Weed@s512
nature-tree-broadleaf-kit|C|tb1=TBE_;tb2=TBI_;tb3=TLI_;tb4=TOK_
nature-tree-cherry-kit|C|tc1=CSM_;tc2=CSW_;tc3=CSY_;tc4=CSYAE_
nature-tree-conifer-kit|C|tn1=CFI_;tn2=CPS_;tn3=CSP_
nature-tree-japan-conifer-kit|C|tj1=JAK_;tj2=JHN_;tj3=JKR_;tj4=JSG_
nature-tree-seasonal-kit|C|ts1=TCH_;ts2=TGI_;ts3=TMA_;ts4=TWI_
office-belt-stanchion-kit|A|bsb=(BL_|BP_|RPT_BP)@t900;bss=SS_@t500;bsa=AF_@t600
office-planter-divider-kit|A|pln=PLN_;plv=LVR_;plt=TRL_
office-security-gate-kit|B|ogc=FC_;ogo=FO_;ogs=SW_
period-nobori-flag-kit|A|nob=NB_;nos=SS_
period-paper-lantern-kit|A|plb=BR_@t900;plh=HK_@t900;plo=OD_@t900;ply=YM_@t900
railway-departure-display-kit|B|dds=DS_@t1200;dvd=VD_@t1000;dws=WS_@t1200
railway-elevator-tower-kit|B|etw=ETW_@t3500
railway-footbridge-kit|B|fcs=CS_@k,t4000,l500;fcwk=CW_@k,t1500,l300;fos=OS_@k,t4000,l500;fow=OW_@k,t2000,l300;fpr=P_@k
railway-platform-bench-kit|A|pb3=B3_@t1500;pbl=BL_@t700;pbo=OW_@t1200
railway-platform-canopy-kit|B|pcc=C_;pce=E_;pci=I_;pcl=L_
railway-platform-door-kit|B|pdbr=B_@t1500;pdf=F_;pdr=R_@t2000;pdss=S_
railway-platform-slab-kit|B|psi=ISL_;psr=RMP_;pss=SID_;pst=STP_
railway-platform-waiting-room-kit|B|wrs=SG_@t2500;wrw=WD_@t2500
railway-station-kiosk-kit|B|ksk=KSK_@t2500
railway-station-name-sign-kit|B|nml=LB_;nms=SP_;nmt=TP_
railway-track-module-kit|B|tkc=PCC_@k,t2500;tks_=PCS_@k,t1800;tkw=WDS_@k
railway-turnout-kit|B|trn=TRN_@t3500,l500
restaurant-entrance-accessories|A|rcs=CS_;rpl=PL_;rsg=SG_;rur=UR_;rwh=WH_@w
restaurant-outdoor-terrace|A|tch=CHR_;tpa=PAR_;tpl=PLN_;ttb=TBL_
restaurant-signage-partition|A|raf=AF_;rlt=LT_;rnr=NR_@w;rrn=RN_@w;rtm=TM_@w;rts=TS_;rwm=WM_@w
restaurant-waiting-area|A|wes=ES_;wmr=MR_;wwb=WB_
room-bonsai-kit|A|bom=Maple@t2500;bop=Pine@t2500
room-clothes-drying-rack-kit|A|crh=DRH_;crx=DRX_
room-genkan-kit|C|ge1=G12_;ge2=G18_;ge3=G24_
room-houseplant-kit|A|hpf=HPF_;hpm=HPM_;hps=HPS_
room-step-ladder-kit|A|sla=AL_@t700;slf_=FS_@t700;slp=PL_;slr=RD_
room-umbrella-stand-kit|A|usr=USR_;uss=USS_
school-assembly-platform-kit|A|apa=A_;apb=B_
school-basketball-goal-kit|A|bga=A_@t1500;bgb=B_@t2200;bgc=C_@t1500
school-classroom-building-kit|B|bsc=.*@t5000,l500
school-gymnasium-building-kit|B|bgy=.*@xlt50,t4000,l500
school-instrument-shelter-kit|A|ins=INS_@t1800
school-monkey-bars-kit|A|mka=A_@t1500;mkb=B_@t1500
school-soccer-goal-kit|A|sga=A_@t1500;sgb=B_@t1500;sgc=C_@t1200
shibuya-commercial-facade-kit|B|bsh=.*@t5000,l500
tokyo-coin-laundry-shopfront|B|bla=AP_;blz=ZK_
tokyo-commercial-corner-kit|B|bco=.*@xlt12,t6500,l500;bcr=.*@xge18,t6000,l500
tokyo-commuter-train-kit|B|trm=MC_@t4500,l500;trl=LC_@t4500,l500
tokyo-convenience-store-kit|B|bcv=CVS_;bct=CVT_
tokyo-department-store-building-kit|B|bds=DS_@t5000,l500
tokyo-elevated-railway-kit|B|ela=.*@k,t5000,l700
tokyo-fashion-building-rounded-corner-kit|B|bfa=.*@t5000,l500
tokyo-highrise-glass-office-tower-kit|B|bgl=.*@t3000,l350
tokyo-highrise-grid-facade-tower-kit|B|bgr=.*@t3000,l350
tokyo-highrise-hotel-tower-kit|B|bho=.*@t3000,l350
tokyo-highrise-mixeduse-podium-tower-kit|B|bmx=.*@t4500,l350
tokyo-kanban-kenchiku-shophouse-kit|B|bkk=.*@t11000,l600
tokyo-machi-koba-workshop-kit|B|bma=.*@xlt8.3,t4000,l400;bmb=.*@xge8.3,t4000,l400
tokyo-midrise-apartment-kit|B|bmi=.*@t4500,l600
tokyo-office-facade-kit|B|bof=.*@t5000,l600
tokyo-shotengai-arcade-kit|B|bar=.*@xlt20,t4000,l500;bas=.*@xge21,t1200,l300
tokyo-station-building-kit|B|bst_=.*@t4000,l500
tokyo-streetlight-kit|A|scl=CL;srl=RL_;sul=UL_@w;swl=WL_@w
tokyo-taxi-sedan-kit|A|txi=(SD|AN)@t4500,l450
tokyo-tower-condominium-kit|B|btc=.*@t4000,l500
tokyo-two-level-lift-parking|A|lp1=.*
tokyo-vehicle-signal-kit|-|
tokyo-zakkyo-building-kit|B|bza=.*@t5000,l600
town-alley-potted-plant-cluster|-|
town-area-wayfinding-map-board|A|map=AMB_(?!MapFace$)@s512
town-back-alley-crate-clutter-kit|A|bc1=BC1_;bc2=BC2_;bc3=BC3_;boc=OC_;bpl=PL_;bpt=PT_;bcs=(RPT_)?(BC2|BC3|BC1).*@yge.2,ylt9;btp=TH_@t1800
town-bakery-pastry-shopfront|B|bbk=.*
town-bamboo-garden-fence-kit|A|bfk=KNJS_@t1200;bfc=KNJC_;bfe=KNJE_;bfy=YTMS_@t1200;byc=YTMC_;bye=YTME_
town-barbershop-storefront|B|bbb=.*
town-bollard-car-stop-kit|A|boY=BFY_;boW=BFW_;boS=BFS_;boR=BR_;boC=BC_;boU=BU_
town-buddhist-temple-gate-hall-kit|A|teh=HD_;teb=BL_@t3000;teg=SM_
town-bus-stop-kit|-|
town-business-hotel-building|B|bbh=.*@t4000,l450
town-capsule-toy-machine-bank|A|cta=.*CTR4.*@t2600;ctb=.*CTR2.*@t1600;cts=CTS_
town-chain-link-fence-kit|A|cl1=CL12S_@w;clc=CL12C_;cle=CL12E_;clg=CL12G_;ch1=CL18S_@w;chc=CL18C_;che=CL18E_;chg=CL18G_
town-community-notice-board|A|nba=NBCA_;nbc=NBCP_;nbp=NBPA_;nbq=NBPP_
town-concrete-block-wall-kit|A|bw4=BW4L_;bw5=BW5L_;bw6=BW6L_;bw7=BW7L_;bw8=BW8L_;bwf=BWF_;bwg=BWG_;bwd=BWD6L_;bwe=BWE6_;bwb=BWB6_;bwc=BWC6_
town-construction-barrier-kit|A|cab=ABAR_;cbr=BAR_@k,t500;ccc=CONE_;cfe=FENCE_;csi=SIGN_
town-convex-traffic-mirror|A|mir=Mirror@t1200
town-covered-bicycle-shelter-kit|A|bsg=(BSG_|BSGA_);bsm=(BSM_|BSMA_|BSP_)
town-danchi-apartment-block|B|bda=.*@t5000,l700
town-disaster-radio-speaker-pole|A|dr2=DRS2_@t1200;dr4=DRS4_@t1400
town-district-nameplate-sign-kit|A|dpa=PA_;dpe=PE_
town-election-poster-board|A|elp=EPLP_;elw=EPLW_;esp=EPSP_;esw=EPSW_
town-fire-safety-street-kit|A|exp=EXP_;exs=EXS_;hyd=HYD_;hsg=SGN_
town-flatbed-truck-kit|A|trk=A_@t3500,l450
town-garbage-bag-pile|A|gbb=GB_;gbn=GBN_
town-garbage-collection-cage|A|gcg=Cage@s512,t900
town-ground-utility-cabinet-kit|A|guv=LV_;gug=PG_;gut=TC_;gur=TR_
town-guardrail-reflector-delineator-kit|A|dbo=BO_;dbw=BW_;ddo=DO_;ddw=DW_;dro=RO_@w;drw=RW_@w;dso=SO_@w;dsw=SW_@w
town-hand-pump-well|A|hwa=HPA_;hwb=HPB_;hwc=HPC_
town-hospital-building-kit|B|bhs=.*@t5000,l700
town-house-carport-gatepost-kit|-|
town-house-nameplate-intercom-panel|-|
town-house-service-yard-kit|A|sep=HPW_@t1100;skt=KTK_@t1300;sld=LDS_;slg=LPG_@t1600
town-izakaya-shopfront-dressing-kit|A|izn=ADN_;ich=CHL_@w,t900;ics=CHS_@w,t800;inr=NRD_@w,t700;inw=NRW_@w,t900;inn=NWN_@w,t700;isd=SDR_@w,t600;ims=MJS_
town-japanese-style-andon-streetlight|A|jlf=LF_@t1200;jmt=MT_@t1800;jwa=WA_@t1500
town-koban-police-box|B|bkn=.*
town-lightweight-steel-prefab-two-storey-office|B|bpo=PO_@t7000,l700
town-mailbox-delivery-locker-kit|A|mbx=MBX_@t900;dlk=DLK_;dla=DLKA_
town-midrise-office-external-stair-building|B|bmo=OF_@t5000,l600
town-milk-box-wall-mount|A|mlk=MB_@w,t400
town-mini-excavator-kit|A|exa=MEA_@t3500;exb=MEB_@t3500
town-motorcycle-kit|A|mca=MCA_@t4500,l400;mcb=MCB_@t4500,l400
town-neighborhood-clinic-shopfront|B|bcl=.*
town-neighborhood-gas-station-kit|B|gas=.*@k,t5000,l500
town-neighborhood-park-play-kit|A|pyb=BAR_@t900;pyf=FTN_@t800;pys=SLD_@t1500;pyn=SND_;pyw=SWG_
town-neighborhood-post-office-branch|B|bpf=.*
town-neighborhood-shrine-torii-kit|A|toa=APR_;gkh=GKH_;gki=GKI_;gkt=GKT_;tok=HKR_;tol=LTN_;tor=MJM_;tos=MJS_;tot=SMT_;toe=TME_;tog=TMG_
town-new-year-kadomatsu-shimenawa-set|A|kad=KAD_@t3000,l300;shi=SHI_@w,y1.3,t1200
town-outdoor-smoking-area-kit|A|sma=ATR_;smb=ATS_;smc=SPC_;sme=SPE_;sms=SPS_;smf=SSF_
town-park-furniture-kit|A|pkn=BND_;pkb=BNP_;pkc=CLK_;pkm=NMP_;pkt=NTB_;pkr=TRL_;pkw=WC_
town-park-post-top-light|A|ppb=BL_@t800;ppg=GL_@t900;ppl=LD_@t1000;pps_=SQ_@t1000
town-parked-bicycle-kit|-|
town-parked-kei-car|A|kca=KCA_@t4500,l450;kcb=KCB_@t4500,l450
town-parked-kei-truck|A|kta=KTA_@t4500,l450;ktb=KTB_@t4500,l450
town-parked-scooter|A|sca=SCA_@t2500,l250;scb=SCB_@t2500,l250;scc=SCC_@t2500,l250
town-parking-lot-equipment-kit|A|pay=PAY_@s512;gate=GATE_;lock=LOCKDN_;sign=SIGN_(?!Field)
town-pedestrian-guard-fence-kit|A|gfs=(GPS_|GPE_|GPA_)@xge1.9,zge-3.5;gfe=GPE_;gfc=GPC_;ggr=(GR4_|GRA_)@k;gge=GRE_;gg2=GR2_;gcs=CFS_
town-pedestrian-overpass-kit|B|og1=G10_@k;og8=G18_@k;opm=PM_@k;otw=TWR_@k
town-pharmacy-drugstore-storefront|B|bph=.*
town-produce-flower-shopfront|C|bpr=PF_;sdf=DF_;sdp=DP_
town-public-phone-booth-kit|A|phb=PHB_@t1400,G;phs=PHS_@t1500;pgb=PGB_@t1400,G;pgs=PGS_@t1500
town-railway-level-crossing-kit|B|xbl=(BBL|BRH)_;xbr=(BBR)_;xrs=RLS_;xrw=RLW_@t1800
town-recycling-bin-kit|A|rcy_=CYL_;rbx=RBX_;rso=SORT_@t900
town-residential-outdoor-storage-shed|A|shd=.*
town-retro-wall-lantern-kit|A|rbh=BH_@w,t700;rcl=CL_@w,t900;rgn=GN_@w,t800;rhl=HL_@w,t1000
town-roadside-jizo-hokora|A|jzh=JZH_@t3000;jzs=JZS_@t1800
town-school-route-flag-stand-sign-kit|A|srf=FS_;srm=MP_;srs=SG_
town-sento-bathhouse-kit|B|bse=.*@t6000,l700
town-shitamachi-diner-shopfront|B|bdn=DN_;bdm=MS_
town-shopfront-display-kit|A|afb=AFB_;dwg=DWG_;mns=MNS_;nbs=NBS_;wdt=WDT_
town-shopfront-lucky-statues|A|mnb=MNB_@t1500;mnk=MNS_@t1500;tkb=TKB_@t1800;tkl=TKS_@t1800
town-shotengai-decorative-streetlight|A|dlb=BN_@t1400;dls=SZ_@t2500;dlw=TW_@t2000
town-shrine-komainu-pair|A|kma=KMA_@t3000;kmu=KMU_@t3000
town-shrine-small-hall-kit|A|shh=HDN_@t4500;sho=HON_
town-shrine-stone-lantern-chozubachi|A|chz=CZB_;ksl=KSL_@t2500
town-sidewalk-standalone-bench|A|bra=BRA_
town-standalone-atm-kiosk|A|atm=ATM_@t1200
town-standalone-bicycle-air-pump-stand|A|aps=APS_@t500
town-standalone-delivery-box-kit|A|cbk=CBK_;cbl=CBL_;cbm=CBM_;cbs=CBS_;cbo=CBO_;cby=CBY_;cbf=CBF_
town-standalone-security-camera-pole|A|sca_=SCP_A;scn=SCP_N
town-station-ticket-gate-kit|B|tga=(AGE|AGC|RPT|GFN)@t7000,l900
town-station-ticket-machine-kit|B|tvm=TVM_@t1800
town-street-post-box-kit|A|pbr=PBR_@t1500
town-street-tree-kit|C|st1=TDW_[A-Za-z]+$;st2=TGK_[A-Za-z]+$;stk=STK_;stg=TPG_
town-suburban-station-building-kit|B|bsu=(STB|CNP|HSB)_@t5000,l600
town-tiled-condominium-tower|B|btl=.*@t4000,l500
town-tobacco-kiosk-shop|B|btk=TKM_@t3000
town-unit-house-site-office|A|unh=UH_@t2200
town-utility-pole-guy-wire-anchor|A|guy=GW_@k
town-vending-machine|-|
vehicle-escalator-kit|B|esg=ESG_@t3500;ess=ESS_@t3500
vehicle-passenger-elevator-kit|B|elc=EL(C|L)_@t3500
'''
def rows():
    out = []
    for ln in SPEC.strip().splitlines():
        slug, pack, body = ln.split('|', 2); items = []
        for it in [x for x in body.replace('|cyber|', '').split(';') if x]:
            name, r = it.split('=', 1); rx, _, op = r.partition('@'); o = {'size': None, 'hi': None, 'lo': None, 'mode': 'c', 'dy': 0, 'glass': False, 'f': []}
            for p in [p for p in op.split(',') if p]:
                if p in 'wk': o['mode'] = p
                elif p == 'G': o['glass'] = True
                elif p[:3] in ('xlt', 'xge', 'ylt', 'yge', 'zlt', 'zge'): o['f'].append((p[0], p[1:3], float(p[3:])))
                elif p[0] == 's': o['size'] = int(p[1:])
                elif p[0] == 't': o['hi'] = int(p[1:])
                elif p[0] == 'l': o['lo'] = int(p[1:])
                elif p[0] == 'y': o['dy'] = float(p[1:])
            items.append((name, rx, o))
        out.append((slug, pack, items))
    return out
if __name__ == '__main__':
    R = rows(); N = [n for _, _, I in R for n, _, _ in I]; print(len(R), 'kits', len(N), 'items', len(set(N)), 'unique'); assert len(set(N)) == len(N), [n for n in N if N.count(n) > 1]
