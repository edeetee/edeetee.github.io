import React from "react";

import { CanvasRenderer } from "@src/lib/CanvasRenderer";
import Head from "next/head";
import { Main } from "@components/css/main";
import { FeedbackRenderer } from "@src/lib/feedbackRenderer";

const Home: React.FC = () => {
    return <>
        <Head>
            <title>Edward Taylor</title>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
            <meta name="format-detection" content="telephone=no" />
            <link rel="icon" sizes="16x16" type="image/webp" href="/favicon/16.webp"></link>
            <link rel="icon" sizes="32x32" type="image/webp" href="/favicon/32.webp"></link>
            <link rel="icon" sizes="64x64" type="image/webp" href="/favicon/64.webp"></link>
        </Head>

        <div className="stage">
            <CanvasRenderer buildRenderer={FeedbackRenderer} />
            <Main />
        </div>
        {/* <AnimatedMe /> */}
    </>
};

export default Home;
