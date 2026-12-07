#!/usr/bin/env python3
"""NOAMIS : agent de prospection LinkedIn (brouillons uniquement).

Chaque jour ouvré, produit un plan d'action : recherches LinkedIn à lancer, notes
de connexion, messages de relance pour les prospects de prospects.md, idées de
commentaires. Le tout arrive dans une Issue GitHub. L'agent n'envoie rien et ne se
connecte pas à LinkedIn : l'automatisation de LinkedIn est interdite par ses
conditions d'utilisation et expose le compte à une restriction. Vous envoyez vous-même.

Variables : GEMINI_API_KEY, GEMINI_MODEL, GITHUB_TOKEN, GITHUB_REPOSITORY, DRY_RUN=1
"""
import os
import sys
from datetime import date
from pathlib import Path

import daily_draft as d  # réutilise Gemini, l'Issue et l'humaniseur

HERE = Path(__file__).parent

PROMPT = """Tu es l'agent de prospection LinkedIn de NOAMIS Sûreté Conseil. Prépare le plan
du jour pour trouver des clients, en français, sans jamais rien inventer.

VOIX NOAMIS :
{voice}

CLIENTS CIBLES ET OFFRE :
{cibles}

PROSPECTS SUIVIS (avec statut) :
{prospects}

Produis exactement ces quatre sections, avec ces titres :

## 1. Recherches LinkedIn du jour
Trois requêtes à copier dans la recherche LinkedIn (mots-clés, titres de poste, filtres
suggérés : localisation, taille d'entreprise). Une ligne de justification chacune.

## 2. Notes de connexion
Cinq modèles de note, 200 caractères maximum chacun, personnalisables avec [prénom] et
[détail à reprendre du profil]. Pas de vente, pas de pitch, une raison précise de se connecter.

## 3. Relances
Pour chaque prospect suivi dont le statut l'exige : le message adapté
(connecte : premier message court qui pose une question ; echange : proposition d'un
échange de 15 minutes ; relance_1 / relance_2 : relance brève et utile ; invite, a_inviter,
ferme : rien). Si aucun prospect n'est renseigné, écris "Aucun prospect suivi : remplissez prospects.md".
Chaque message : 400 caractères maximum, vouvoiement, une seule question.

## 4. Commentaires à poster
Trois types de posts à repérer sur LinkedIn aujourd'hui (sujets que lisent nos cibles) et,
pour chacun, un modèle de commentaire de 2 à 3 phrases qui apporte un point de vue.

Règles : aucun chiffre, client ou résultat inventé ; pas de tiret cadratin ; pas de lien ;
pas de promesse de résultat ; ton sobre.
"""


def read(name, default=""):
    p = HERE / name
    return p.read_text(encoding="utf-8") if p.exists() else default


def main():
    prompt = PROMPT.format(
        voice=read("linkedin_agent/voice.md"),
        cibles=read("cibles.md"),
        prospects=read("prospects.md", "Aucun prospect renseigné."),
    )
    if os.environ.get("DRY_RUN"):
        print(prompt)
        return 0
    text, _report = d.humanize_text(d.ask_gemini(prompt))
    body = (
        "**Plan de prospection du jour. À relire : rien n'est envoyé automatiquement. "
        "Envoyez les messages vous-même depuis LinkedIn (limite prudente : environ 20 invitations par jour).**\n\n"
        + text
    )
    print("Issue créée :", d.create_issue(f"Prospection LinkedIn du {date.today():%d/%m/%Y}", body))
    return 0


if __name__ == "__main__":
    sys.exit(main())
