# Data Prep (Job-Skill data)

## Overview
Data preparation methods found in this section of code are used to retrieve the job-skill data. This data is eventually used to influence the chatbot's decisions in recommending courses.

## Contents
This folder includes:
- ./data-scraping: data scraping from Adzuna API 
- ./data-cleaning-and analysis: data cleaning of scraped data and topic clustering using BERTopic
- ./sentence-classifier: two rounds of sentence classification to mine sentences containing specific information, followed by skill retrieval with NER
- ./data: raw data and manipulated data