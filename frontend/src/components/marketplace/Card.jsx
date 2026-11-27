import React from 'react';
import styled from 'styled-components';

export const Card = ({ item, onContact }) => {
  const title = item?.title || 'Product title';
  const description = item?.description || 'Product description and details';
  const price = item?.price ? `₹${item.price}` : '$499.49';
  const image = item?.images?.[0];

  return (
    <StyledWrapper>
      <div 
        className="card" 
        onClick={() => onContact?.(item)}
      >
        <div className="card-img">
          {image ? (
            <img src={image} alt={title} />
          ) : (
            <div className="placeholder-pattern" />
          )}
          {item?.condition && (
            <span className="badge">
              {item.condition === 'like_new' ? 'Like New' : item.condition === 'good' ? 'Good' : 'Fair'}
            </span>
          )}
        </div>
        <div className="card-info">
          <p className="text-title" title={title}>{title}</p>
          <p className="text-body">{description}</p>
        </div>
        <div className="card-footer">
          <span className="text-title">{price}</span>
          <div 
            className="card-button"
            title="Contact Seller"
            onClick={(e) => {
              e.stopPropagation();
              onContact?.(item);
            }}
          >
            <svg className="svg-icon" viewBox="0 0 20 20">
              <path d="M17.72,5.011H8.026c-0.271,0-0.49,0.219-0.49,0.489c0,0.271,0.219,0.489,0.49,0.489h8.962l-1.979,4.773H6.763L4.935,5.343C4.926,5.316,4.897,5.309,4.884,5.286c-0.011-0.024,0-0.051-0.017-0.074C4.833,5.166,4.025,4.081,2.33,3.908C2.068,3.883,1.822,4.075,1.795,4.344C1.767,4.612,1.962,4.853,2.231,4.88c1.143,0.118,1.703,0.738,1.808,0.866l1.91,5.661c0.066,0.199,0.252,0.333,0.463,0.333h8.924c0.116,0,0.22-0.053,0.308-0.128c0.027-0.023,0.042-0.048,0.063-0.076c0.026-0.034,0.063-0.058,0.08-0.099l2.384-5.75c0.062-0.151,0.046-0.323-0.045-0.458C18.036,5.092,17.883,5.011,17.72,5.011z" />
              <path d="M8.251,12.386c-1.023,0-1.856,0.834-1.856,1.856s0.833,1.853,1.856,1.853c1.021,0,1.853-0.83,1.853-1.853S9.273,12.386,8.251,12.386z M8.251,15.116c-0.484,0-0.877-0.393-0.877-0.874c0-0.484,0.394-0.878,0.877-0.878c0.482,0,0.875,0.394,0.875,0.878C9.126,14.724,8.733,15.116,8.251,15.116z" />
              <path d="M13.972,12.386c-1.022,0-1.855,0.834-1.855,1.856s0.833,1.853,1.855,1.853s1.854-0.83,1.854-1.853S14.994,12.386,13.972,12.386z M13.972,15.116c-0.484,0-0.878-0.393-0.878-0.874c0-0.484,0.394-0.878,0.878-0.878c0.482,0,0.875,0.394,0.875,0.878C14.847,14.724,14.454,15.116,13.972,15.116z" />
            </svg>
          </div>
        </div>
      </div>
    </StyledWrapper>
  );
};

const StyledWrapper = styled.div`
  width: 100%;
  display: flex;
  justify-content: center;

  .card {
   width: 100%;
   max-width: 250px;
   height: 310px;
   padding: .85em;
   background: #ffffff;
   border-radius: 1rem;
   position: relative;
   overflow: hidden;
   border: 1px solid #f1f5f9;
   box-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04);
   display: flex;
   flex-direction: column;
   justify-content: space-between;
   cursor: pointer;
   transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, border-color 0.2s ease;
  }

  .card:hover {
   transform: translateY(-3px);
   box-shadow: 0 12px 24px rgba(0, 0, 0, 0.08);
  }

  .card:active {
   transform: translateY(-1px) scale(0.99);
  }

  .card-img {
   background-color: #fee8e7;
   height: 50%;
   width: 100%;
   border-radius: .75rem;
   position: relative;
   overflow: hidden;
  }

  .placeholder-pattern {
   width: 100%;
   height: 100%;
   background: linear-gradient(135deg, #fee8e7 0%, #ffcaa6 100%);
  }

  .card-img img {
   width: 100%;
   height: 100%;
   object-fit: cover;
   display: block;
   border-radius: inherit;
  }

  .badge {
   position: absolute;
   top: 8px;
   left: 8px;
   background: rgba(255, 255, 255, 0.95);
   backdrop-filter: blur(4px);
   color: #ee6963;
   font-size: 10px;
   font-weight: 700;
   padding: 2px 7px;
   border-radius: 9999px;
   box-shadow: 0 1px 4px rgba(0,0,0,0.08);
   z-index: 2;
  }

  .card-info {
   padding-top: 8%;
   flex: 1;
   display: flex;
   flex-direction: column;
   overflow: hidden;
  }

  svg {
   width: 18px;
   height: 18px;
   fill: currentColor;
  }

  .card-footer {
   width: 100%;
   display: flex;
   justify-content: space-between;
   align-items: center;
   padding-top: 10px;
   border-top: 1px solid #f1f5f9;
   margin-top: auto;
  }

  /*Text*/
  .text-title {
   font-weight: 800;
   font-size: 0.95em;
   line-height: 1.35;
   color: #0f172a;
   white-space: nowrap;
   overflow: hidden;
   text-overflow: ellipsis;
  }

  .card-footer .text-title {
   font-weight: 900;
   font-size: 1.15em;
   color: #ee6963;
  }

  .text-body {
   font-size: .8em;
   color: #64748b;
   line-height: 1.4;
   padding-top: 3px;
   display: -webkit-box;
   -webkit-line-clamp: 2;
   -webkit-box-orient: vertical;
   overflow: hidden;
  }

  /*Button*/
  .card-button {
   border: 1px solid #0f172a;
   color: #0f172a;
   display: flex;
   align-items: center;
   justify-content: center;
   padding: .4em;
   cursor: pointer;
   border-radius: 50px;
   transition: .25s ease-in-out;
  }


  .card-button:hover {
   border: 1px solid #ee6963;
   background-color: #ee6963;
   color: #ffffff;
  }

  html.dark & .card {
   background: #0a0a0c;
   border-color: #1f1f24;
  }

  html.dark & .card-img {
   background-color: #18181b;
  }

  html.dark & .badge {
   background: rgba(10, 10, 12, 0.92);
  }

  html.dark & .card-footer {
   border-top-color: #1f1f24;
  }

  html.dark & .text-title {
   color: #f4f4f5;
  }

  html.dark & .card-footer .text-title {
   color: #ee6963;
  }

  html.dark & .text-body {
   color: #a1a1aa;
  }

  html.dark & .card-button {
   border-color: #d4d4d8;
   color: #f4f4f5;
  }
`;

export default Card;
