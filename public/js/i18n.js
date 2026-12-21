/* ================= Langues FR / EN =================
   Le français est la langue du site. L’anglais n’est activé que si le visiteur clique sur « EN ».
   Le choix est conservé pendant la navigation (session du navigateur), puis le site repart en français.
   Pour corriger une traduction : modifier la phrase anglaise dans EN ci-dessous. */
(function(){
const EN={
/* ——— Commande et paiement (étape 5) ——— */
"Livraison":"Delivery","Livraison à domicile":"Home delivery","Livraison en point relais":"Pick-up point delivery","Adresse":"Address","Complément (facultatif)":"Address line 2 (optional)","Ville":"City",
"Point relais souhaité (facultatif)":"Preferred pick-up point (optional)","Nom et adresse du point relais":"Pick-up point name and address",
"Laissez vide : nous choisissons le point relais le plus proche de votre adresse et vous l’indiquons dans l’e-mail d’expédition.":"Leave empty and we will choose the pick-up point closest to your address and confirm it in the shipping email.",
"Code promo":"Promo code","Code (facultatif)":"Code (optional)","Appliquer":"Apply","Payer":"Pay","Offerte":"Free",
"Paiement sécurisé par Stripe : carte bancaire, Apple Pay ou Google Pay. Vous êtes redirigé(e) vers la page de paiement Stripe ; BELLA NOVA n’a jamais accès à vos coordonnées bancaires.":"Secure payment by Stripe: card, Apple Pay or Google Pay. You will be redirected to the Stripe payment page; BELLA NOVA never has access to your card details.",
"Montant confirmé par la boutique avant le paiement.":"Amount confirmed by the shop before payment.","Redirection vers le paiement…":"Redirecting to payment…",
"Code appliqué.":"Code applied.","Code appliqué : livraison offerte.":"Code applied: free delivery.","Ce code n’est pas valable.":"This code is not valid.","Vous avez déjà utilisé ce code.":"You have already used this code.",
"Le paiement en ligne n’est pas encore activé : aucune commande ne peut être passée pour le moment.":"Online payment is not active yet: orders cannot be placed for the moment.",
"Merci de compléter vos coordonnées, votre adresse et d’accepter les conditions de vente.":"Please complete your details and address, and accept the terms of sale.","Choisissez un mode de livraison.":"Please choose a delivery method.",
"Un article de votre panier n’est plus disponible : retirez-le pour continuer.":"An item in your bag is no longer available: please remove it to continue.",
"Aucun mode de livraison n’est encore disponible.":"No delivery method is available yet.",
"Votre paiement a bien été transmis à Stripe. Votre commande est confirmée dès que la banque valide le paiement, en général en quelques secondes : vous recevez alors un e-mail de confirmation et la retrouvez dans votre compte.":"Your payment has been sent to Stripe. Your order is confirmed as soon as the bank approves it, usually within seconds: you will then receive a confirmation email and find it in your account.",
"Paiement annulé : aucune somme n’a été prélevée. Votre panier est conservé.":"Payment cancelled: you have not been charged. Your bag has been kept.",
"Supprimer mon compte":"Delete my account","Votre compte a été supprimé.":"Your account has been deleted.",
"Vous pouvez télécharger toutes les données que BELLA NOVA conserve sur vous, ou supprimer définitivement votre compte.":"You can download all the data BELLA NOVA holds about you, or permanently delete your account.",
/* ——— Compte client et formulaires connectés (étape 3) ——— */
"Se connecter":"Sign in","Mot de passe oublié ?":"Forgot your password?","J’ai déjà un compte":"I already have an account",
"Mot de passe (8 caractères minimum)":"Password (8 characters minimum)","Je souhaite recevoir la newsletter BELLA NOVA (désinscription à tout moment).":"I would like to receive the BELLA NOVA newsletter (unsubscribe at any time).",
"Vos données servent uniquement à gérer votre compte et vos commandes. Voir la page Données personnelles.":"Your data is only used to manage your account and orders. See our Privacy page.",
"Mot de passe oublié":"Forgotten password","Saisissez votre adresse : vous recevrez un lien pour choisir un nouveau mot de passe.":"Enter your email address and we will send you a link to choose a new password.",
"Recevoir le lien":"Send me the link","Retour à la connexion":"Back to sign in","Vérifiez votre boîte mail":"Check your inbox",
"Nous venons de vous envoyer un e-mail. Cliquez sur le lien qu’il contient pour continuer. Pensez à regarder dans les courriers indésirables.":"We have just sent you an email. Click the link inside to continue. Please check your spam folder too.",
"Nouveau mot de passe":"New password","Nouveau mot de passe (8 caractères minimum)":"New password (8 characters minimum)","Enregistrer":"Save",
"Mes adresses":"My addresses","Aucune adresse enregistrée.":"No saved address.","Ajouter une adresse":"Add an address","Type":"Type","Livraison":"Delivery","Facturation":"Billing",
"Nom complet":"Full name","Adresse":"Address","Complément (facultatif)":"Address line 2 (optional)","Code postal":"Postcode","Ville":"City","Téléphone (facultatif)":"Phone (optional)","Téléphone":"Phone",
"Adresse par défaut":"Default address","Enregistrer l’adresse":"Save address","Utiliser par défaut":"Set as default","Supprimer":"Remove",
"Mes informations":"My details","Mes données personnelles":"My personal data","Télécharger mes données":"Download my data",
"Vous pouvez télécharger toutes les données que BELLA NOVA conserve sur vous. Pour supprimer votre compte, écrivez-nous depuis la page Nous contacter.":"You can download all the data BELLA NOVA holds about you. To delete your account, write to us from the Contact page.",
"En attente de paiement":"Awaiting payment","Payée":"Paid","En préparation":"Being prepared","Expédiée":"Shipped","Livrée":"Delivered","Annulée":"Cancelled","Remboursée":"Refunded","Remboursée en partie":"Partially refunded",
"Merci, votre inscription est confirmée.":"Thank you, you are now subscribed.",
"En vous inscrivant, vous acceptez de recevoir la newsletter BELLA NOVA. Désinscription à tout moment par le lien présent dans chaque e-mail.":"By subscribing, you agree to receive the BELLA NOVA newsletter. You can unsubscribe at any time using the link in every email.",
"Merci, votre message a bien été envoyé. Nous vous répondons sous 48 heures ouvrées.":"Thank you, your message has been sent. We reply within 48 working hours.",
"E-mail ou mot de passe incorrect.":"Incorrect email or password.",
/* ——— En-tête, bandeaux, navigation ——— */
"Aperçu BELLA NOVA · Articles, marques et visuels d’exemple · Aucun paiement réel":"BELLA NOVA preview · Sample items, brands and visuals · No real payment",
"Livraison en point relais offerte dès 60 €":"Free pick-up delivery over €60",
"Retours sous 14 jours":"Returns within 14 days",
"Articles de marques authentiques":"Authentic designer pieces",
"Rechercher":"Search","Ouvrir le menu":"Open menu","BELLA NOVA, accueil":"BELLA NOVA, home",
"Mon compte":"My account","Mes favoris":"My wishlist","Panier":"Bag","Navigation principale":"Main navigation",
"Langue":"Language","Menu":"Menu","Fermer":"Close","Que recherchez-vous ?":"What are you looking for?",
"Nouveautés":"New in","Femme":"Women","Homme":"Men","Enfant":"Kids","Sacs":"Bags","Chaussures":"Shoes",
"Accessoires":"Accessories","Nos marques":"Our brands","Promotions":"Sale","Tout voir":"View all",
"Par catégorie":"By category","À la une":"Featured","Prêt-à-porter":"Ready-to-wear","Souliers":"Footwear",
"Maroquinerie":"Leather goods","Sacs et accessoires":"Bags & accessories","Enfant 4–12 ans":"Kids 4–12 years",
"Fille":"Girls","Garçon":"Boys","Nouveautés femme":"New in for women","Nouveautés homme":"New in for men","Nouveautés enfant":"New in for kids",
"Robes":"Dresses","Manteaux et vestes":"Coats & jackets","Manteaux":"Coats","Chemises et hauts":"Shirts & tops","Chemises":"Shirts",
"Pantalons et jupes":"Trousers & skirts","Pantalons":"Trousers","Mailles":"Knitwear","Escarpins":"Pumps","Bottes et bottines":"Boots & ankle boots",
"Baskets":"Sneakers","Cabas":"Totes","Sacs bandoulière":"Crossbody bags","Pochettes":"Clutches","Carrés et foulards":"Silk squares & scarves",
"Carrés de soie":"Silk squares","Bijoux":"Jewellery","Lunettes":"Eyewear","Ceintures":"Belts",
"Arrivages de la semaine":"This week’s arrivals","Les derniers arrivages":"The latest arrivals","Sélection BELLA NOVA":"BELLA NOVA selection",
"Découvrir":"Discover","Découvrez l’univers":"Explore the world of","Accueil":"Home","Marque":"Brand",
"Nous contacter":"Contact us","Livraison en point relais":"Pick-up point delivery",
/* ——— Accueil ——— */
"Collection automne-hiver":"Autumn-winter collection","L’hiver,":"Winter,","en douceur":"made soft",
"Laine, cachemire et cuir : les pièces de marques de la saison, à prix doux.":"Wool, cashmere and leather: the season’s designer pieces at gentle prices.",
"Découvrir la collection":"Discover the collection","Le vestiaire":"The men’s","masculin":"wardrobe",
"Caban, maille mérinos et baskets en cuir, sélectionnés pour durer.":"Pea coats, merino knits and leather sneakers, chosen to last.",
"Découvrir Homme":"Shop men","Petits prix,":"Gentle prices,","grandes maisons":"great houses",
"Des articles authentiques jusqu’à −50 %, dans la limite des stocks.":"Authentic pieces at up to −50%, while stocks last.",
"Voir les promotions":"Shop the sale","Précédent":"Previous","Suivant":"Next",
"L’allure parisienne":"Parisian allure","Le cuir, pièce par pièce":"Leather, piece by piece","Découvrir les sacs":"Discover bags",
"La robe de la saison":"The dress of the season","Le caban, essentiel d’hiver":"The pea coat, a winter essential","Douceur de saison":"Seasonal softness",
"Une étoile nouvelle dans votre garde-robe":"A new star in your wardrobe","Vous aimerez aussi":"You may also like",
"Authenticité garantie":"Guaranteed authenticity","Authenticité":"Authenticity",
"Uniquement des articles authentiques, achetés auprès de fournisseurs identifiés.":"Only authentic pieces, sourced from verified suppliers.",
"Expédition sous 1 à 2 jours ouvrés. Offerte dès 60 €.":"Dispatched within 1 to 2 working days. Free over €60.",
"Rétractation en ligne depuis votre compte, remboursement rapide.":"Cancel online from your account, with a fast refund.",
"Livraison et retours":"Delivery & returns","Un service attentif, de la commande au retour.":"Attentive service, from order to return.",
"Mise en scène BELLA NOVA":"BELLA NOVA styling","Photo d’illustration":"Illustrative photo",
"Comptes bientôt disponibles":"Accounts coming soon",
/* ——— Pied de page ——— */
"Lettre d’information":"Newsletter","Les nouveaux arrivages, en avant-première":"New arrivals, before anyone else",
"Adresse e-mail":"Email address","Votre adresse e-mail":"Your email address","S’inscrire":"Sign up",
"Services":"Services","Questions fréquentes":"FAQ","Guide des tailles":"Size guide","Commandes":"Orders",
"Retours et rétractation":"Returns & cancellation","Suivi de commande":"Order tracking","Paiement sécurisé":"Secure payment",
"Se rétracter":"Cancel my order","La maison BELLA NOVA":"The house of BELLA NOVA","Notre histoire":"Our story","Nos engagements":"Our commitments",
"Informations légales":"Legal information","Mentions légales":"Legal notice","Conditions générales de vente":"Terms and conditions of sale",
"Données personnelles":"Personal data","Cookies":"Cookies","Garanties légales":"Legal warranties","Suivez BELLA NOVA":"Follow BELLA NOVA",
"© 2026 BELLA NOVA · France (Français)":"© 2026 BELLA NOVA · France (English)",
"Merci, votre inscription est notée (aperçu).":"Thank you, you’re on the list (preview).",
/* ——— Catégories ——— */
"Robes fluides, manteaux de laine, souliers et sacs de cuir : une sélection de marques reconnues, vérifiées pièce par pièce, à des prix pensés pour durer dans votre garde-robe.":"Flowing dresses, wool coats, shoes and leather bags: a selection of renowned brands, checked piece by piece, at prices made to last in your wardrobe.",
"Les essentiels du vestiaire masculin : caban, maille mérinos, chemise Oxford, baskets en cuir. Des pièces de marques, sobres et bien coupées.":"The men’s wardrobe essentials: pea coat, merino knit, Oxford shirt, leather sneakers. Understated, well-cut designer pieces.",
"Des vêtements et chaussures de marques pour les enfants de 4 à 12 ans, choisis pour leur douceur et leur solidité.":"Designer clothes and shoes for children aged 4 to 12, chosen for their softness and durability.",
"Cabas en cuir grainé, sacs bandoulière, pochettes du soir. Des sacs de marques à prix doux, souvent en exemplaire unique.":"Grained leather totes, crossbody bags, evening clutches. Designer bags at gentle prices, often one of a kind.",
"Escarpins, bottines et baskets en cuir pour toute la famille.":"Leather pumps, ankle boots and sneakers for the whole family.",
"Carrés de soie, bijoux, ceintures et lunettes pour signer une tenue.":"Silk squares, jewellery, belts and eyewear to finish any look.",
"Les derniers arrivages, sélectionnés un à un. Beaucoup de pièces n’existent qu’en très petite quantité : une fois parties, elles ne reviennent pas.":"The latest arrivals, selected one by one. Many pieces exist in very small quantities: once they’re gone, they won’t be back.",
"Des articles de marques à prix réduit, dans la limite des stocks disponibles.":"Designer pieces at reduced prices, while stocks last.",
"BELLA NOVA est un revendeur indépendant, non affilié aux marques qu’il propose. Les marques ci-dessous sont des exemples pour cet aperçu.":"BELLA NOVA is an independent reseller, not affiliated with the brands it offers. The brands below are examples for this preview.",
"Afficher plus":"Show more","Afficher moins":"Show less","Filtrer & trier":"Filter & sort","Filtrer et trier":"Filter and sort",
"Trier par":"Sort by","Prix croissant":"Price: low to high","Prix décroissant":"Price: high to low","Prix maximum":"Maximum price",
"Nouveautés uniquement":"New in only","Effacer":"Clear","Voir plus d’articles":"View more items","Nouveauté":"New","Pièce unique":"One of a kind",
"Ajout rapide":"Quick add","Ajout rapide · choisir la taille":"Quick add · choose a size","Ajouter aux favoris":"Add to wishlist",
/* ——— Fiche produit ——— */
"Couleur":"Colour","Taille":"Size","Ajouter au panier":"Add to bag","Partager":"Share","Copier le lien":"Copy link",
"Sélectionnez votre taille":"Select your size","Dernière pièce disponible":"Last piece available","Article épuisé":"Sold out","Taille épuisée":"Size sold out",
"En stock, expédié sous 1 à 2 jours ouvrés":"In stock, dispatched within 1 to 2 working days",
"Article authentique · Neuf avec étiquette":"Authentic item · New with tags","Article authentique · Neuf":"Authentic item · New",
"Article authentique · Neuf avec étui":"Authentic item · New with case","Article authentique · Neuf en boîte":"Authentic item · New in box",
"Livraison en point relais, offerte dès 60 €":"Pick-up point delivery, free over €60","14 jours pour changer d’avis":"14 days to change your mind",
"Description":"Description","Composition et entretien":"Composition & care",
"BELLA NOVA est un revendeur indépendant. Cet article provient d’un fournisseur identifié dont nous conservons la facture.":"BELLA NOVA is an independent reseller. This item comes from a verified supplier whose invoice we keep on file.",
"Livraison uniquement en point relais en France métropolitaine : 4,90 €, offerte dès 60 €. Expédition sous 1 à 2 jours ouvrés. Retours acceptés sous 14 jours après réception.":"Pick-up point delivery only, within mainland France: €4.90, free over €60. Dispatched within 1 to 2 working days. Returns accepted within 14 days of receipt.",
"Il a probablement trouvé preneur : nos pièces sont souvent en quantité limitée.":"It has probably found a new home: our pieces are often available in limited quantities.",
"Un article a disparu du site ?":"An item has disappeared from the site?",
"Unique":"One size",
/* Noms des produits */
"Robe portefeuille fluide":"Flowing wrap dress","Manteau droit en laine mélangée":"Straight wool-blend coat","Chemise oversize en popeline":"Oversized poplin shirt",
"Pantalon large à pinces":"Pleated wide-leg trousers","Pull doux en maille":"Soft knit jumper","Escarpins en cuir":"Leather pumps",
"Bottines à talon bloc":"Block-heel ankle boots","Baskets en cuir lisse":"Smooth leather sneakers","Sac cabas en cuir grainé":"Grained leather tote bag",
"Sac bandoulière demi-lune":"Half-moon crossbody bag","Pochette du soir satinée":"Satin evening clutch","Carré en soie imprimé":"Printed silk square",
"Collier étoile doré":"Gold star necklace","Lunettes de soleil rondes":"Round sunglasses","Manteau caban en drap de laine":"Wool cloth pea coat",
"Chemise Oxford coupe droite":"Straight-fit Oxford shirt","Pull en laine mérinos":"Merino wool jumper","Chino slim en coton":"Slim cotton chinos",
"Baskets basses en cuir":"Low-top leather sneakers","Bottines Chelsea en daim":"Suede Chelsea boots","Ceinture en cuir lisse":"Smooth leather belt",
"Sac messager en toile et cuir":"Canvas and leather messenger bag","Robe à smocks fleurie":"Floral smocked dress","T-shirt étoile en coton bio":"Organic cotton star T-shirt",
"Pull col rond en maille douce":"Soft knit crew-neck jumper","Chino enfant en coton":"Kids’ cotton chinos","Baskets à scratch":"Hook-and-loop sneakers",
"Casquette en toile":"Canvas cap",
/* Descriptions */
"Robe portefeuille en viscose fluide, encolure en V, ceinture à nouer. Longueur midi, tombé souple.":"Wrap dress in flowing viscose, V-neck, tie belt. Midi length with a soft drape.",
"Manteau droit mi-long, revers crantés, deux poches à rabat. Une coupe intemporelle.":"Mid-length straight coat, notched lapels, two flap pockets. A timeless cut.",
"Chemise ample en popeline de coton, col classique, boutonnage nacré.":"Relaxed cotton poplin shirt, classic collar, pearlescent buttons.",
"Pantalon taille haute à jambe large, pinces devant, poches italiennes.":"High-waisted wide-leg trousers, front pleats, slanted pockets.",
"Pull en maille douce et légère, col rond côtelé, coupe légèrement ample.":"Soft, lightweight knit jumper, ribbed crew neck, slightly relaxed fit.",
"Escarpins pointus, talon de 8 cm, cuir lisse. Semelle intérieure rembourrée.":"Pointed pumps, 8 cm heel, smooth leather. Padded insole.",
"Bottines en daim, talon bloc de 5 cm, zip intérieur.":"Suede ankle boots, 5 cm block heel, inside zip.",
"Baskets minimalistes en cuir pleine fleur, semelle cousue.":"Minimalist full-grain leather sneakers, stitched sole.",
"Grand cabas en cuir grainé, anses portées épaule, poche zippée intérieure. Format A4.":"Large grained leather tote, shoulder handles, inside zip pocket. Fits A4.",
"Petit sac bandoulière, rabat aimanté, bandoulière réglable.":"Small crossbody bag, magnetic flap, adjustable strap.",
"Pochette enveloppe en satin, chaînette amovible.":"Satin envelope clutch, detachable chain.",
"Carré 90 × 90 cm, bords roulottés main.":"90 × 90 cm square, hand-rolled edges.",
"Fin collier avec pendentif étoile, chaîne réglable de 40 à 45 cm.":"Fine necklace with star pendant, adjustable chain from 40 to 45 cm.",
"Monture ronde, verres teintés catégorie 3, protection UV400.":"Round frame, category 3 tinted lenses, UV400 protection.",
"Caban croisé, col tailleur, boutons gravés.":"Double-breasted pea coat, tailored collar, engraved buttons.",
"Chemise en coton Oxford, col boutonné, coupe droite.":"Oxford cotton shirt, button-down collar, straight fit.",
"Pull fin col rond en mérinos, finitions côtelées.":"Fine merino crew-neck jumper, ribbed trims.",
"Chino coupe slim, coton stretch, quatre poches.":"Slim-fit chinos, stretch cotton, four pockets.",
"Bottines Chelsea en daim, élastiques latéraux, semelle gomme.":"Suede Chelsea boots, elastic side panels, gum sole.",
"Ceinture 3,5 cm en cuir lisse, boucle dorée brossée.":"3.5 cm smooth leather belt, brushed gold buckle.",
"Sac messager en toile enduite et cuir, bandoulière réglable.":"Coated canvas and leather messenger bag, adjustable strap.",
"Robe légère à smocks, manches courtes volantées.":"Light smocked dress, short ruffled sleeves.",
"T-shirt manches courtes, imprimé étoile.":"Short-sleeved T-shirt with star print.",
"Pull col rond en maille douce, facile à enfiler.":"Soft knit crew-neck jumper, easy to pull on.",
"Pantalon chino à taille élastiquée réglable.":"Chino trousers with adjustable elasticated waist.",
"Baskets à fermeture scratch, semelle souple antidérapante.":"Hook-and-loop sneakers, flexible non-slip sole.",
"Casquette en toile de coton, réglable à l’arrière.":"Cotton canvas cap, adjustable at the back.",
/* Matières */
"100 % coton.":"100% cotton.","100 % coton. Lavage à 40 °C.":"100% cotton. Machine wash at 40 °C.","100 % laine mérinos.":"100% merino wool.","100 % soie.":"100% silk.",
"100 % viscose. Lavage à 30 °C, séchage à plat.":"100% viscose. Machine wash at 30 °C, dry flat.","60 % laine, 40 % polyester. Nettoyage à sec.":"60% wool, 40% polyester. Dry clean only.",
"70 % laine, 30 % polyamide.":"70% wool, 30% polyamide.","98 % coton, 2 % élasthanne.":"98% cotton, 2% elastane.","Acétate.":"Acetate.",
"Coton biologique.":"Organic cotton.","Coton et acrylique.":"Cotton and acrylic.","Coton stretch.":"Stretch cotton.","Croûte de cuir velours.":"Suede split leather.",
"Cuir de vachette grainé.":"Grained cowhide leather.","Cuir de vachette.":"Cowhide leather.","Cuir lisse, doublure textile.":"Smooth leather, textile lining.",
"Cuir velours, semelle caoutchouc.":"Suede, rubber sole.","Cuir, semelle caoutchouc.":"Leather, rubber sole.","Dessus et doublure cuir, semelle synthétique.":"Leather upper and lining, synthetic sole.",
"Laine mérinos et acrylique.":"Merino wool and acrylic.","Laiton doré à l’or fin.":"Brass plated with fine gold.","Polyester recyclé et viscose.":"Recycled polyester and viscose.",
"Satin de polyester.":"Polyester satin.","Synthétique, semelle caoutchouc.":"Synthetic, rubber sole.","Toile enduite, finitions cuir.":"Coated canvas, leather trims.",
/* Couleurs */
"Noir":"Black","Camel":"Camel","Ivoire":"Ivory","Chocolat":"Chocolate","Marine":"Navy","Beige":"Beige","Bleu ciel":"Sky blue","Bordeaux":"Burgundy",
"Doré":"Gold","Gris chiné":"Heather grey","Olive":"Olive","Rose poudré":"Powder pink","Écru":"Ecru",
"noir":"black","camel":"camel","ivoire":"ivory","chocolat":"chocolate","marine":"navy","beige":"beige","bleu ciel":"sky blue","bordeaux":"burgundy",
"doré":"gold","gris chiné":"heather grey","olive":"olive","rose poudré":"powder pink","écru":"ecru",
/* Recherche */
"Robe":"Dress","Manteau":"Coat","Sac":"Bag","Cuir":"Leather","Soie":"Silk",
"Aucun article trouvé. Essayez « robe », « cuir » ou le nom d’une marque.":"No items found. Try “dress”, “leather” or a brand name.",
/* ——— Panier, favoris, notifications ——— */
"Votre panier est vide":"Your bag is empty","Découvrir les nouveautés":"Discover new arrivals","Supprimer":"Remove","Ajouter un":"Add one","Retirer un":"Remove one",
"Sous-total":"Subtotal","Livraison point relais":"Pick-up point delivery","Offerte":"Free","offerte":"free of charge","Plus que":"Only",
"pour la livraison offerte en point relais":"to go for free pick-up point delivery",
"Commander":"Checkout","Continuer mes achats":"Continue shopping",
"Les pièces que vous avez gardées de côté. Beaucoup sont en quantité limitée.":"The pieces you’ve set aside. Many are in limited supply.",
"Touchez le cœur sur un article pour le retrouver ici.":"Tap the heart on any item to find it here.",
"Ajouté à vos favoris":"Added to your wishlist","Pièce unique : elle est déjà dans votre panier.":"One of a kind: it’s already in your bag.",
"Stock maximum atteint pour cette taille.":"Maximum stock reached for this size.","Pièce unique : une seule disponible.":"One of a kind: only one available.",
"Stock maximum atteint.":"Maximum stock reached.","Lien copié":"Link copied","Compte créé":"Account created",
/* ——— Commande ——— */
"Commande":"Checkout","Finaliser la commande":"Complete your order","Vos coordonnées":"Your details","Prénom":"First name","Nom":"Last name","E-mail":"Email",
"Téléphone (avis d’arrivée du colis)":"Phone (parcel arrival notice)","Votre point relais":"Your pick-up point","Code postal":"Postcode",
"Saisissez votre code postal pour afficher les points relais proches. Sur la boutique en ligne, une carte Mondial Relay s’affichera ici.":"Enter your postcode to see nearby pick-up points. On the online shop, a Mondial Relay map will appear here.",
"Points relais d’exemple pour cet aperçu.":"Sample pick-up points for this preview.","Paiement":"Payment",
"Aperçu : aucun paiement n’est demandé. Sur la boutique en ligne, le paiement sécurisé sera géré par Stripe.":"Preview: no payment is requested. On the online shop, secure payment will be handled by Stripe.",
"J’ai lu et j’accepte les conditions générales de vente et la politique de retours.":"I have read and accept the terms and conditions of sale and the returns policy.",
"Récapitulatif":"Order summary","Total":"Total",
"Merci de compléter vos coordonnées et d’accepter les conditions de vente.":"Please complete your details and accept the terms of sale.",
"Choisissez un point relais avant de valider.":"Please choose a pick-up point before confirming.",
"12 rue de la République, 75011 · Lun–sam 7h–20h":"12 rue de la République, 75011 · Mon–Sat 7am–8pm",
"3 avenue Victor Hugo, 75011 · Lun–ven 9h–19h":"3 avenue Victor Hugo, 75011 · Mon–Fri 9am–7pm",
"Parvis de la gare, 75011 · 7j/7, 24h/24":"Station forecourt, 75011 · Open 24/7","Consigne automatique de la gare":"Station parcel locker",
"Merci pour votre commande":"Thank you for your order","Commande test":"Test order",
"Commande d’essai : aucun paiement n’a été effectué. Le stock a été mis à jour. Sur la vraie boutique, un e-mail de confirmation partirait maintenant.":"Test order: no payment has been taken. Stock has been updated. On the live shop, a confirmation email would now be sent.",
"Mes commandes":"My orders",
/* ——— Compte ——— */
"Suivez vos commandes, gérez vos retours et retrouvez vos favoris.":"Track your orders, manage your returns and find your wishlist.",
"Créer un compte":"Create an account","Mot de passe":"Password","Créer mon compte":"Create my account",
"Compte de démonstration, enregistré uniquement dans votre navigateur.":"Demo account, stored only in your browser.","Vos avantages":"Your benefits",
"Suivi de commande, rétractation en ligne en deux clics, favoris sauvegardés et accès en avant-première aux nouveaux arrivages.":"Order tracking, online cancellation in two clicks, a saved wishlist and early access to new arrivals.",
"En préparation (test)":"Being prepared (test)","Aucune commande pour le moment.":"No orders yet.","Se déconnecter":"Sign out",
/* ——— Pages d’information ——— */
"BELLA NOVA est née d’une conviction simple : les belles pièces de marque ne devraient pas être réservées à quelques-uns.":"BELLA NOVA was born from a simple belief: beautiful designer pieces shouldn’t be reserved for the few.",
"BELLA NOVA est née d’une conviction simple : les belles pièces de marque ne devraient pas être réservées à quelques-uns. Nous sélectionnons chaque article auprès de fournisseurs de confiance, nous le vérifions, puis nous vous le proposons à un prix juste.":"BELLA NOVA was born from a simple belief: beautiful designer pieces shouldn’t be reserved for the few. We source every item from trusted suppliers, check it, then offer it to you at a fair price.",
"Nous sélectionnons des vêtements, chaussures, sacs et accessoires de marques auprès de magasins de déstockage et de fournisseurs de confiance. Chaque article est vérifié avant d’être mis en ligne : authenticité, état, qualité. Nous le proposons ensuite à un prix juste, pour toute la famille.":"We select designer clothing, shoes, bags and accessories from outlet stores and trusted suppliers. Every item is checked before it goes online: authenticity, condition, quality. We then offer it at a fair price, for the whole family.",
"Chaque article provient d’un fournisseur identifié. Nous conservons les factures.":"Every item comes from a verified supplier. We keep all invoices on file.",
"Des descriptions honnêtes : matière, taille, état.":"Honest descriptions: material, size, condition.","Des prix clairs, sans fausse promotion.":"Clear prices, with no fake discounts.",
"Nos arrivages suivent les opportunités : beaucoup de pièces existent en très petite quantité, parfois en exemplaire unique.":"Our arrivals follow opportunities: many pieces exist in very small quantities, sometimes as one of a kind.",
"Choisissez votre point relais lors de la commande. Nous ne livrons pas à domicile.":"Choose your pick-up point at checkout. We do not offer home delivery.",
"Tarif":"Price","Délais":"Delivery times","Retrait":"Collection",
"Préparation et expédition sous 1 à 2 jours ouvrés, livraison en général sous 3 à 5 jours ouvrés. Un e-mail de suivi vous est envoyé dès l’expédition.":"Prepared and dispatched within 1 to 2 working days, usually delivered within 3 to 5 working days. A tracking email is sent as soon as your order ships.",
"Présentez une pièce d’identité et le code reçu. Le colis est conservé 10 jours en point relais.":"Show an ID and the code you received. Parcels are held for 10 days at the pick-up point.",
"Vous disposez de 14 jours à compter de la réception de votre commande pour changer d’avis, sans justification.":"You have 14 days from receipt of your order to change your mind, with no reason required.",
"1. Signalez votre retour":"1. Notify us of your return",
"Cliquez sur « Se rétracter » depuis votre compte, puis confirmez. Un accusé de réception vous est envoyé par e-mail.":"Click “Cancel my order” in your account, then confirm. An acknowledgement is sent to you by email.",
"2. Renvoyez l’article sous 14 jours":"2. Send the item back within 14 days",
"Les frais de retour sont à votre charge. Nous vous conseillons un envoi suivi en point relais.":"Return shipping costs are your responsibility. We recommend a tracked pick-up point shipment.",
"3. Remboursement":"3. Refund",
"Sous 14 jours maximum après votre demande, frais de livraison initiaux compris, sur le moyen de paiement utilisé.":"Within 14 days of your request at the latest, including the original delivery costs, to the payment method used.",
"Se rétracter depuis mon compte":"Cancel from my account",
"Vos articles sont-ils authentiques ?":"Are your items authentic?",
"Oui. Tous nos articles proviennent de magasins de déstockage et de fournisseurs identifiés, dont nous conservons les factures.":"Yes. All our items come from outlet stores and verified suppliers, and we keep their invoices on file.",
"Pourquoi vos prix sont-ils plus bas qu’en boutique ?":"Why are your prices lower than in store?",
"Nous achetons des fins de séries et des surplus de stock.":"We buy end-of-line pieces and surplus stock.",
"Quels moyens de paiement acceptez-vous ?":"Which payment methods do you accept?",
"Carte bancaire, Apple Pay, Google Pay et PayPal, via un paiement sécurisé.":"Bank card, Apple Pay, Google Pay and PayPal, via secure payment.",
"Carte bancaire, Apple Pay, Google Pay et PayPal.":"Bank card, Apple Pay, Google Pay and PayPal.",
"Combien coûte la livraison ?":"How much is delivery?","4,90 €, offerte dès 60 €.":"€4.90, free over €60.",
"4,90 €, offerte dès 60 € d’achat, en France métropolitaine.":"€4.90, free on orders over €60, within mainland France.",
"Livrez-vous à domicile ?":"Do you deliver to home addresses?","Non, uniquement en point relais, en France métropolitaine.":"No, only to pick-up points, within mainland France.",
"Comment retourner un article ?":"How do I return an item?","Depuis votre compte, bouton « Se rétracter ».":"From your account, using the “Cancel my order” button.",
"Nous répondons sous 48 heures ouvrées, du lundi au samedi.":"We reply within 48 working hours, Monday to Saturday.",
"N° de commande (facultatif)":"Order number (optional)","Message":"Message","Envoyer":"Send",
"Message prêt. Dans cet aperçu, il n’est envoyé nulle part.":"Message ready. In this preview, it isn’t sent anywhere.",
"Les tailles indiquées sont celles de chaque marque. Les mesures détaillées figureront sur chaque fiche produit.":"Sizes shown are each brand’s own. Detailed measurements will appear on each product page.",
"Tailles exprimées en âge : 4 ans ≈ 104 cm · 6 ans ≈ 116 cm · 8 ans ≈ 128 cm · 10 ans ≈ 140 cm · 12 ans ≈ 152 cm.":"Sizes given by age: 4 yrs ≈ 104 cm · 6 yrs ≈ 116 cm · 8 yrs ≈ 128 cm · 10 yrs ≈ 140 cm · 12 yrs ≈ 152 cm.",
"Le paiement est géré par Stripe, prestataire de paiement certifié : carte bancaire, Apple Pay et Google Pay. BELLA NOVA n’a jamais accès à vos coordonnées bancaires.":"Payment is handled by Stripe, a certified payment provider: card, Apple Pay and Google Pay. BELLA NOVA never has access to your card details.",
"Les mentions légales, les conditions générales de vente, la politique de données personnelles et les garanties légales seront publiées ici une fois complétées (SIRET, adresse, médiateur de la consommation).":"The legal notice, terms and conditions of sale, personal data policy and legal warranties will be published here once completed (SIRET number, address, consumer mediator).",
"Page introuvable":"Page not found","Retour à l’accueil":"Back to home",
"Vêtements":"Clothing","Tops et chemises":"Tops & shirts","Pantalons et jeans":"Trousers & jeans","Jupes":"Skirts","Vestes et manteaux":"Jackets & coats",
"T-shirts et polos":"T-shirts & polos","Pulls et sweats":"Jumpers & sweatshirts","Chaussures et accessoires":"Shoes & accessories","Essentiels":"Essentials",
"Sacs à main":"Handbags","Sacs à dos":"Backpacks","Portefeuilles":"Wallets","Par univers":"By department",
"Chaussures femme":"Women’s shoes","Chaussures homme":"Men’s shoes","Chaussures enfant":"Kids’ shoes",
"Sacs femme":"Women’s bags","Sacs homme":"Men’s bags","Accessoires femme":"Women’s accessories","Accessoires homme":"Men’s accessories","Accessoires enfant":"Kids’ accessories",
"Les souliers de la saison":"The shoes of the season","Le détail qui signe une tenue":"The detail that defines a look","Des maisons choisies une à une":"Houses chosen one by one",
"Une sélection de pièces de marques authentiques, vérifiées une à une.":"A selection of authentic designer pieces, checked one by one.",
"Bientôt disponible":"Coming soon","Les pièces de cette sélection arrivent prochainement.":"The pieces in this selection are arriving soon.",
"Revenez très vite, ou découvrez nos derniers arrivages.":"Come back shortly, or discover our latest arrivals.",
"Disponibilité":"Availability","En stock uniquement":"In stock only","En stock":"In stock",
"Tout effacer":"Clear all","Épuisé":"Sold out","Aucun article ne correspond à votre sélection.":"No items match your selection.","Effacer les filtres":"Clear filters"
};
const ALIAS={"Instagram":"Instagram","TikTok":"TikTok","Vinted":"Vinted"};
const PAT=[
 [/^(\d+) articles?$/,m=>m[1]+(m[1]==='1'?' item':' items')],
 [/^(\d+) articles? consultés? sur (\d+)$/,m=>`You’ve viewed ${m[1]} of ${m[2]} item${m[2]==='1'?'':'s'}`],
 [/^Voir (\d+) articles?$/,m=>`View ${m[1]} item${m[1]==='1'?'':'s'}`],
 [/^(\d+) résultats?$/,m=>m[1]+(m[1]==='1'?' result':' results')],
 [/^\+(\d+) couleurs?$/,m=>`+${m[1]} colour${m[1]==='1'?'':'s'}`],
 [/^(\d+) ans$/,m=>m[1]+' yrs'],
 [/^Taille (.+?)(, épuisée)?$/,m=>'Size '+size(m[1])+(m[2]?', sold out':'')],
 [/^(.+) · Taille (.+)$/,m=>t(m[1])+' · Size '+size(m[2])],
 [/^(.+) · (.+) · ×(\d+)$/,m=>t(m[1])+' · '+size(m[2])+' · ×'+m[3]],
 [/^Panier \((\d+)\)$/,m=>`Bag (${m[1]})`],
 [/^Mes favoris \((\d+)\)$/,m=>`My wishlist (${m[1]})`],
 [/^Commande test (.+)$/,m=>'Test order '+m[1]],
 [/^Commande (BN-\d+)$/,m=>'Order '+m[1]],
 [/^Bonjour (.+)$/,m=>'Hello '+m[1]],
 [/^Point relais : (.+)$/,m=>'Pick-up point: '+m[1]],
 [/^Total : (.+)$/,m=>'Total: '+m[1]],
 [/^Valider la commande test · (.+)$/,m=>'Place test order · '+m[1]],
 [/^Rétractation demandée pour (.+) : un accusé de réception serait envoyé par e-mail\.$/,m=>`Cancellation requested for ${m[1]}: an acknowledgement would be sent by email.`],
 [/^Tous les articles (.+) disponibles chez BELLA NOVA\. Marque d’exemple pour cet aperçu\.$/,m=>`All ${m[1]} items available at BELLA NOVA. Sample brand for this preview.`],
 [/^Le compte (.+) de BELLA NOVA arrive bientôt\.$/,m=>`The BELLA NOVA ${m[1]} account is coming soon.`],
 [/^(Instagram|TikTok|Vinted) : compte bientôt disponible$/,m=>`${m[1]}: account coming soon`],
 [/^Plus que (\d+) pièces disponibles$/,m=>`Only ${m[1]} pieces left`],
 [/^Diapositive (\d+)$/,m=>'Slide '+m[1]],
 [/^Jusqu’à (\d+) €$/,m=>'Up to €'+m[1]],
 [/^Vue (\d+)$/,m=>'View '+m[1]],
 [/^Copiez ce lien : (.+)$/,m=>'Copy this link: '+m[1]],
 [/^(.+) \((.+)\) n’est plus disponible dans cette quantité\.$/,m=>`${t(m[1])} (${size(m[2])}) is no longer available in this quantity.`],
 [/^· (.+)$/,m=>'· '+t(m[1])],
 [/^(\d+),(\d) km$/,m=>m[1]+'.'+m[2]+' km'],
 [/^(.+ ×\d+)(, .+ ×\d+)+$/,m=>m[0].split(', ').map(x=>{const k=x.match(/^(.+) (×\d+)$/);return k?t(k[1])+' '+k[2]:x}).join(', ')],
 [/^(.+), ([a-zéèêàç ]+)$/,m=>(EN[m[1]]&&EN[m[2]])?EN[m[1]]+', '+EN[m[2]]:null]
];
function size(s){return EN[s]||s.replace(/^(\d+) ans$/,'$1 yrs')}
function price(s){return s.replace(/(\d{1,3}(?:[   ]\d{3})*),(\d{2})\s?€/g,(m,a,b)=>'€'+a.replace(/[   ]/g,',')+'.'+b).replace(/(\d+)\s?€/g,'€$1').replace(/(\d)\s%/g,'$1%')}
function t(s){const r=tr(s);return r==null?s:r}
function tr(raw){const k=raw.replace(/\s+/g,' ').trim();if(!k)return null;
  if(Object.prototype.hasOwnProperty.call(EN,k))return price(EN[k]);
  for(const [re,f] of PAT){const m=k.match(re);if(m){const r=f(m);if(r!=null)return price(r)}}
  if(/\d\s?€|\d\s%/.test(k)&&!/[a-zà-ÿ]{3,}/i.test(k.replace(/€/g,'')))return price(k);
  return null}
const ATTRS=['placeholder','aria-label','alt','title','data-q'];
const ORIG=new WeakMap();
let lang='fr'; try{if(sessionStorage.getItem('bn-lang')==='en')lang='en'}catch(e){}
function skip(n){const p=n.parentElement;return !p||p.closest('script,style,svg,.langsw')}
function applyEN(root){
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;const todo=[];
  while(n=w.nextNode()){if(!skip(n))todo.push(n)}
  for(const n of todo){const o=ORIG.has(n)?ORIG.get(n):n.nodeValue;const r=tr(o);
    if(r!=null){const lead=o.match(/^\s*/)[0],trail=o.match(/\s*$/)[0];ORIG.set(n,o);const v=lead+r+trail;if(n.nodeValue!==v)n.nodeValue=v}}
  const els=root.nodeType===1?[root,...root.querySelectorAll('*')]:[...root.querySelectorAll('*')];
  for(const e of els){if(e.closest('svg')&&!e.matches('svg'))continue;for(const a of ATTRS){if(!e.hasAttribute(a))continue;const key='data-fr-'+a;
    const o=e.hasAttribute(key)?e.getAttribute(key):e.getAttribute(a);const r=tr(o);
    if(r!=null){e.setAttribute(key,o);if(e.getAttribute(a)!==r)e.setAttribute(a,r)}}}
}
function restoreFR(){
  const w=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){if(ORIG.has(n)){n.nodeValue=ORIG.get(n);ORIG.delete(n)}}
  document.querySelectorAll('*').forEach(e=>{for(const a of ATTRS){const key='data-fr-'+a;if(e.hasAttribute(key)){e.setAttribute(a,e.getAttribute(key));e.removeAttribute(key)}}});
}
const FR_TITLE=document.title;
let busy=false;
const mo=new MutationObserver(muts=>{if(lang!=='en'||busy)return;busy=true;
  try{for(const m of muts){if(m.type==='childList')m.addedNodes.forEach(x=>{if(x.nodeType===1)applyEN(x);else if(x.nodeType===3&&!skip(x)){const r=tr(x.nodeValue);if(r!=null){ORIG.set(x,x.nodeValue);x.nodeValue=x.nodeValue.match(/^\s*/)[0]+r+x.nodeValue.match(/\s*$/)[0]}}});
    else if(m.type==='characterData'&&!skip(m.target)){const x=m.target;ORIG.delete(x);const r=tr(x.nodeValue);if(r!=null){ORIG.set(x,x.nodeValue);x.nodeValue=x.nodeValue.match(/^\s*/)[0]+r+x.nodeValue.match(/\s*$/)[0]}}
    else if(m.type==='attributes'&&ATTRS.includes(m.attributeName)){const e=m.target;e.removeAttribute('data-fr-'+m.attributeName);applyEN(e)}}}
  finally{mo.takeRecords();busy=false}});
function setLang(l){lang=l;try{sessionStorage.setItem('bn-lang',l)}catch(e){}
  document.documentElement.lang=l;
  document.querySelectorAll('.langsw button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===l)));
  busy=true;
  if(l==='en'){applyEN(document.documentElement);document.title=EN[FR_TITLE]||FR_TITLE.replace(/Mode de marques/,'Designer fashion')}
  else{restoreFR();document.title=FR_TITLE}
  mo.takeRecords();busy=false}
window.bnTr=s=>lang==='en'?(tr(s)||''):'';
document.addEventListener('click',e=>{const b=e.target.closest('.langsw button');if(!b)return;e.preventDefault();e.stopPropagation();if(b.dataset.lang!==lang)setLang(b.dataset.lang)},true);
mo.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
if(lang==='en')setLang('en');
})();
